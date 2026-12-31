
(() => {
  "use strict";

  const SUPABASE_URL = window.SUPABASE_URL;
  const SUPABASE_KEY = window.SUPABASE_PUBLISHABLE_KEY;
  const SPACE_ID = "8b30c119-fa40-46ce-80b3-381c5c72674b";
  const SITE_URL = "https://kompozutor.github.io/vovari-nasha-terytoriia/";

  const ALLOWED_USERS = {
    "33769a72-7aed-4eaf-991a-f8e6abc73f56": "Арі",
    "5b04b7a6-0c46-4189-9cee-3f56f58663ad": "Вов"
  };

  const $ = id => document.getElementById(id);

  if (!window.supabase || !SUPABASE_URL || !SUPABASE_KEY) {
    alert("Помилка підключення Supabase. Перевір config.js.");
    return;
  }

  const client = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  let currentUser = null;

  function showMessage(id, text) {
    const element = $(id);
    if (element) element.textContent = text;
  }

  function showPrivateArea(show) {
    $("auth").classList.toggle("hidden", show);
    $("inside").classList.toggle("hidden", !show);
  }

  // Відновлення пароля
  const authPanel = $("auth");

  const forgotButton = document.createElement("button");
  forgotButton.type = "button";
  forgotButton.textContent = "ЗАБУЛИ ПАРОЛЬ?";
  forgotButton.style.marginTop = "12px";
  forgotButton.style.background = "#35436c";
  $("login-form").appendChild(forgotButton);

  const recoveryPanel = document.createElement("section");
  recoveryPanel.id = "recovery-panel";
  recoveryPanel.className = "hidden";
  recoveryPanel.innerHTML = `
    <h2>🔐 Відновлення пароля</h2>
    <p>Введи новий пароль для свого акаунта.</p>
    <form id="new-password-form">
      <input id="new-password" type="password"
        placeholder="Новий пароль" minlength="6"
        autocomplete="new-password" required>
      <input id="repeat-password" type="password"
        placeholder="Повтори новий пароль" minlength="6"
        autocomplete="new-password" required>
      <button type="submit">ЗБЕРЕГТИ НОВИЙ ПАРОЛЬ</button>
    </form>
    <p id="recovery-message" aria-live="polite"></p>
  `;
  authPanel.appendChild(recoveryPanel);

  function showRecoveryForm() {
    $("login-form").classList.add("hidden");
    recoveryPanel.classList.remove("hidden");
    showMessage("auth-message", "Посилання підтверджено. Встанови новий пароль.");
  }

  forgotButton.addEventListener("click", async () => {
    const email = $("email").value.trim().toLowerCase();

    if (!email) {
      showMessage("auth-message", "Спочатку введи електронну пошту.");
      $("email").focus();
      return;
    }

    if (
      email !== "arianabolog884@gmail.com" &&
      email !== "loiskent460@gmail.com"
    ) {
      showMessage("auth-message", "Ця адреса не належить учасникам простору.");
      return;
    }

    showMessage("auth-message", "Надсилаємо лист для відновлення...");

    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: SITE_URL
    });

    if (error) {
      showMessage("auth-message", "Помилка: " + error.message);
      return;
    }

    showMessage(
      "auth-message",
      "Лист надіслано. Перевір пошту та папку Спам."
    );
  });

  $("new-password-form").addEventListener("submit", async event => {
    event.preventDefault();

    const password = $("new-password").value;
    const repeated = $("repeat-password").value;

    if (password.length < 6) {
      showMessage("recovery-message", "Пароль має містити щонайменше 6 символів.");
      return;
    }

    if (password !== repeated) {
      showMessage("recovery-message", "Паролі не збігаються.");
      return;
    }

    showMessage("recovery-message", "Зберігаємо новий пароль...");

    const { data, error } = await client.auth.updateUser({ password });

    if (error) {
      showMessage("recovery-message", "Помилка: " + error.message);
      return;
    }

    showMessage("recovery-message", "Новий пароль збережено! ❤️💙");

    if (data.user) {
      await checkAccess(data.user);
    }
  });

  // Завантаження щоденника
  async function loadDiary() {
    const list = $("diary-list");
    list.textContent = "Завантаження записів...";

    const { data, error } = await client
      .from("diary_entries")
      .select("id,user_id,title,content,created_at")
      .eq("space_id", SPACE_ID)
      .order("created_at", { ascending: false });

    if (error) {
      list.textContent = "Помилка щоденника: " + error.message;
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

      const title = document.createElement("h3");
      title.textContent = entry.title || "Без назви";

      const author = document.createElement("small");
      author.textContent = ALLOWED_USERS[entry.user_id] || "Учасник";

      const content = document.createElement("p");
      content.textContent = entry.content || "";

      const date = document.createElement("small");
      date.textContent = entry.created_at
        ? new Date(entry.created_at).toLocaleString("uk-UA")
        : "";

      // Кнопка видалення нотатки
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "ВИДАЛИТИ";
      deleteButton.style.display = "block";
      deleteButton.style.marginTop = "12px";
      deleteButton.style.background = "#8b354f";
      deleteButton.style.color = "white";
      deleteButton.style.border = "0";
      deleteButton.style.borderRadius = "8px";
      deleteButton.style.padding = "10px 16px";
      deleteButton.style.cursor = "pointer";

      deleteButton.addEventListener("click", async () => {
        if (!currentUser || !ALLOWED_USERS[currentUser.id]) {
          showMessage("diary-message", "Спочатку увійди у свій акаунт.");
          return;
        }

        const confirmed = confirm(
          `Видалити нотатку «${entry.title || "Без назви"}»?`
        );

        if (!confirmed) return;

        deleteButton.disabled = true;
        deleteButton.textContent = "ВИДАЛЯЄМО...";

        const { error } = await client
          .from("diary_entries")
          .delete()
          .eq("id", entry.id)
          .eq("space_id", SPACE_ID);

        if (error) {
          deleteButton.disabled = false;
          deleteButton.textContent = "ВИДАЛИТИ";
          showMessage("diary-message", "Помилка видалення: " + error.message);
          return;
        }

        showMessage("diary-message", "Нотатку видалено! ❤️💙");
        await loadDiary();
      });

      article.append(title, author, content, date, deleteButton);
      list.appendChild(article);
    });
  }

  // Перевірка доступу
  async function checkAccess(user) {
    if (!user || !ALLOWED_USERS[user.id]) {
      await client.auth.signOut();
      currentUser = null;
      showPrivateArea(false);
      showMessage("auth-message", "Цей акаунт не має доступу.");
      return;
    }

    const { data, error } = await client
      .from("couple_members")
      .select("user_id,display_name,role")
      .eq("space_id", SPACE_ID);

    if (error) {
      currentUser = null;
      showPrivateArea(false);
      showMessage("auth-message", "Помилка перевірки доступу: " + error.message);
      return;
    }

    const isMember = data?.some(member => member.user_id === user.id);

    if (!isMember) {
      await client.auth.signOut();
      currentUser = null;
      showPrivateArea(false);
      showMessage("auth-message", "Тебе немає серед учасників простору.");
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
        ALLOWED_USERS[member.user_id] || member.display_name || "Учасник";
      members.appendChild(item);
    });

    await loadDiary();
  }

  // Вхід
  $("login-form").addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("email").value.trim().toLowerCase();
    const password = $("password").value;

    showMessage("auth-message", "Перевіряємо вхід...");

    const { data, error } = await client.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showMessage("auth-message", "Помилка входу: " + error.message);
      return;
    }

    await checkAccess(data.user);
  });

  // Вихід
  $("logout").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();

    currentUser = null;
    showPrivateArea(false);
    $("password").value = "";

    showMessage(
      "auth-message",
      error ? "Помилка виходу: " + error.message : "Ти вийшов із простору."
    );
  });

  // Створення нотатки
  $("diary-form").addEventListener("submit", async event => {
    event.preventDefault();

    if (!currentUser || !ALLOWED_USERS[currentUser.id]) {
      showMessage("diary-message", "Спочатку увійди у свій акаунт.");
      return;
    }

    const title = $("diary-title").value.trim();
    const content = $("diary-content").value.trim();

    if (!title || !content) {
      showMessage("diary-message", "Заповни назву та текст запису.");
      return;
    }

    showMessage("diary-message", "Зберігаємо запис...");

    const { error } = await client
      .from("diary_entries")
      .insert({
        space_id: SPACE_ID,
        user_id: currentUser.id,
        title,
        content
      });

    if (error) {
      showMessage("diary-message", "Помилка збереження: " + error.message);
      return;
    }

    $("diary-form").reset();
    showMessage("diary-message", "Запис збережено! ❤️💙");
    await loadDiary();
  });

  // Відновлення сесії після перезавантаження
  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      showRecoveryForm();
    }
  });

  async function restoreSession() {
    showPrivateArea(false);

    const { data, error } = await client.auth.getSession();

    if (error) {
      showMessage("auth-message", "Помилка перевірки сесії: " + error.message);
      return;
    }

    if (data.session?.user) {
      await checkAccess(data.session.user);
    }
  }

  restoreSession();
})();
