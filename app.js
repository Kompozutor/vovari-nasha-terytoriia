
(() => {
  "use strict";

  const SUPABASE_URL = window.SUPABASE_URL;
  const SUPABASE_KEY = window.SUPABASE_PUBLISHABLE_KEY;
  const SPACE_ID = "8b30c119-fa40-46ce-80b3-381c5c72674b";

  const ALLOWED_USERS = {
    "33769a72-7aed-4eaf-991a-f8e6abc73f56": "Арі",
    "5b04b7a6-0c46-4189-9cee-3f56f58663ad": "Вов"
  };

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const $ = id => document.getElementById(id);

  let currentUser = null;

  function message(id, text) {
    $(id).textContent = text;
  }

  function showPrivateArea(show) {
    $("auth").classList.toggle("hidden", show);
    $("inside").classList.toggle("hidden", !show);
  }

  async function loadDiary() {
    const list = $("diary-list");
    list.textContent = "Завантаження записів...";

    const { data, error } = await client
      .from("diary_entries")
      .select("id,user_id,title,content,created_at")
      .eq("space_id", SPACE_ID)
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Не вдалося завантажити щоденник.";
      return;
    }

    list.innerHTML = "";

    if (!data || data.length === 0) {
      list.textContent = "Поки що записів немає. ❤️💙";
      return;
    }

    data.forEach(entry => {
      const article = document.createElement("article");
      article.className = "diary-entry";

      const heading = document.createElement("h3");
      heading.textContent = entry.title;

      const author = document.createElement("small");
      author.textContent =
        ALLOWED_USERS[entry.user_id] || "Учасник";

      const content = document.createElement("p");
      content.textContent = entry.content;

      const date = document.createElement("small");
      date.textContent = new Date(entry.created_at)
        .toLocaleString("uk-UA");

      article.append(heading, author, content, date);
      list.appendChild(article);
    });
  }

  async function checkAccess(user) {
    if (!user || !ALLOWED_USERS[user.id]) {
      await client.auth.signOut();
      currentUser = null;
      showPrivateArea(false);
      message("auth-message", "Цей акаунт не має доступу до простору.");
      return;
    }

    const { data, error } = await client
      .from("couple_members")
      .select("user_id,display_name,role")
      .eq("space_id", SPACE_ID);

    if (error || !data || !data.some(member => member.user_id === user.id)) {
      await client.auth.signOut();
      currentUser = null;
      showPrivateArea(false);
      message("auth-message", "Не вдалося підтвердити членство у просторі.");
      return;
    }

    currentUser = user;
    showPrivateArea(true);

    $("welcome-name").textContent =
      "❤️ Вітаємо, " + ALLOWED_USERS[user.id] + "! 💙";

    $("space-status").textContent =
      "Доступ підтверджено. Це ваш спільний простір.";

    const members = $("members");
    members.innerHTML = "";

    data.forEach(member => {
      const item = document.createElement("span");
      item.className = "member";
      item.textContent =
        ALLOWED_USERS[member.user_id] || member.display_name;
      members.appendChild(item);
    });

    await loadDiary();
  }

  $("login-form").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;

    message("auth-message", "Перевіряємо вхід...");

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      message("auth-message", "Помилка входу. Перевір пошту та пароль.");
      return;
    }

    await checkAccess(data.user);
  });

  $("logout").addEventListener("click", async () => {
    await client.auth.signOut();
    currentUser = null;
    showPrivateArea(false);
    $("password").value = "";
    message("auth-message", "Ти вийшов із простору.");
  });

  $("diary-form").addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser || !ALLOWED_USERS[currentUser.id]) {
      message("diary-message", "Спочатку увійди у свій акаунт.");
      return;
    }

    const title = $("diary-title").value.trim();
    const content = $("diary-content").value.trim();

    if (!title || !content) return;

    message("diary-message", "Зберігаємо запис...");

    const { error } = await client
      .from("diary_entries")
      .insert({
        space_id: SPACE_ID,
        user_id: currentUser.id,
        title,
        content
      });

    if (error) {
      message("diary-message", "Не вдалося зберегти запис: " + error.message);
      return;
    }

    $("diary-form").reset();
    message("diary-message", "Запис збережено! ❤️💙");
    await loadDiary();
  });

  client.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user) {
      checkAccess(session.user);
    }

    if (event === "SIGNED_OUT") {
      currentUser = null;
      showPrivateArea(false);
    }
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      message("auth-message", "Не вдалося перевірити сесію.");
      return;
    }

    if (data.session?.user) {
      checkAccess(data.session.user);
    }
  });

  showPrivateArea(false);
})();
