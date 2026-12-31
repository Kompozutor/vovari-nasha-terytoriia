(() => {
  const client = window.supabase.createClient(
    window.SUPABASE_URL,
    window.SUPABASE_PUBLISHABLE_KEY
  );

  const ALLOWED_EMAILS = [
    "loiskent460@gmail.com",
    "arianabolog884@gmail.com"
  ];

  const $ = id => document.getElementById(id);
  const start = new Date("2025-11-21T00:00:00+02:00");
  const days = Math.max(0, Math.floor(
    (Date.now() - start.getTime()) / 86400000
  ));

  $("days").textContent = days.toLocaleString("uk-UA");
  $("year").textContent = new Date().getFullYear();

  function showMessage(message, isError = false) {
    $("auth-message").textContent = message;
    $("auth-message").style.color =
      isError ? "#ff9b9b" : "#ffd2df";
  }

  function allowed(email) {
    return ALLOWED_EMAILS.includes(
      (email || "").trim().toLowerCase()
    );
  }

  async function refresh() {
    const { data: { session }, error } =
      await client.auth.getSession();

    if (error) showMessage(error.message, true);

    if (session && !allowed(session.user.email)) {
      await client.auth.signOut();
      $("auth").classList.remove("hidden");
      $("inside").classList.add("hidden");
      showMessage("Цей акаунт не має доступу до простору.", true);
      return;
    }

    $("auth").classList.toggle("hidden", !!session);
    $("inside").classList.toggle("hidden", !session);

    if (!session) return;

    $("welcome-name").textContent = "Вітаємо у нашому просторі";
    $("space-status").textContent =
      "Перевіряємо учасників простору…";

    const { data, error: memberError } = await client
      .from("couple_members")
      .select("display_name, role")
      .eq("space_id", window.COUPLE_SPACE_ID);

    if (memberError) {
      $("space-status").textContent =
        "Не вдалося прочитати учасників: " + memberError.message;
      return;
    }

    const own = data.find(m =>
      m.display_name === "Вов" || m.display_name === "Арі"
    );

    $("welcome-name").textContent =
      own ? `Привіт, ${own.display_name}!` : "Привіт!";

    $("space-status").textContent = data.length
      ? "Спільний простір знайдено. Учасники:"
      : "Список учасників порожній або прихований.";

    $("members").innerHTML = "";

    data.forEach(m => {
      const tag = document.createElement("span");
      tag.className = "member";
      tag.textContent = m.display_name;
      $("members").appendChild(tag);
    });
  }

  $("login-form").addEventListener("submit", async e => {
    e.preventDefault();
    showMessage("Перевіряємо доступ…");

    const email = $("email").value.trim().toLowerCase();

    if (!allowed(email)) {
      showMessage("Ця електронна адреса не має доступу.", true);
      return;
    }

    const { error } = await client.auth.signInWithPassword({
      email,
      password: $("password").value
    });

    if (error) {
      showMessage(error.message, true);
      return;
    }

    showMessage("");
    await refresh();
    await loadDiary();
  });

  $("logout").addEventListener("click", async () => {
    await client.auth.signOut();
    await refresh();
  });

  async function loadDiary() {
    const { data: { session } } = await client.auth.getSession();

    if (!session || !allowed(session.user.email)) return;

    const { data, error } = await client
      .from("diary_entries")
      .select("id, title, content, created_at")
      .eq("space_id", window.COUPLE_SPACE_ID)
      .order("created_at", { ascending: false });

    const list = $("diary-list");
    list.innerHTML = "";

    if (error) {
      $("diary-message").textContent =
        "Помилка завантаження: " + error.message;
      return;
    }

    data.forEach(entry => {
      const item = document.createElement("article");
      item.className = "diary-entry";

      const heading = document.createElement("h3");
      heading.textContent = entry.title;

      const content = document.createElement("p");
      content.textContent = entry.content;

      const date = document.createElement("small");
      date.textContent =
        new Date(entry.created_at).toLocaleString("uk-UA");

      item.append(heading, content, date);
      list.appendChild(item);
    });
  }

  $("diary-form").addEventListener("submit", async event => {
    event.preventDefault();

    const { data: { session } } = await client.auth.getSession();

    if (!session || !allowed(session.user.email)) return;

    const title = $("diary-title").value.trim();
    const content = $("diary-content").value.trim();

    if (!title || !content) return;

    const { error } = await client.from("diary_entries").insert({
      space_id: window.COUPLE_SPACE_ID,
      title,
      content
    });

    if (error) {
      $("diary-message").textContent =
        "Не вдалося зберегти: " + error.message;
      return;
    }

    $("diary-form").reset();
    $("diary-message").textContent = "Запис збережено ❤️";
    await loadDiary();
  });

  client.auth.onAuthStateChange(() => {
    refresh();
    loadDiary();
  });

  refresh();
  loadDiary();
})();
