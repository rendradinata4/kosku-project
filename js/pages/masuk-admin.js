// Halaman masuk khusus admin. Hanya akun berperan "admin" yang diterima.
const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// Maskot interaktif (js/core/mascot.js)
const mascot =
  window.MascotLoginController && document.querySelector("#mascotStage")
    ? new MascotLoginController("#mascotStage", {
        emailInput: document.querySelector("input[name=email]"),
      })
    : null;
if (mascot) {
  const pw = document.querySelector("input[name=password]");
  mascot.bindPassword(pw, pw.nextElementSibling, { toggleSelf: false });
}

// Tujuan setelah login: hanya nama file .html lokal (mencegah pengalihan ke situs lain)
const nextParam = params.get("next") || "";
const nextValid = /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(nextParam);
const TUJUAN = nextValid ? nextParam : "admin.html";

function pesan(teks) {
  const el = $("#msg");
  el.textContent = teks;
  el.className = "auth-msg error";
  el.hidden = !teks;
  if (mascot && teks) mascot.triggerError();
}

// Tombol Lihat/Sembunyikan password
document.querySelectorAll(".pw-toggle").forEach((b) =>
  b.addEventListener("click", () => {
    const input = b.previousElementSibling;
    const tampil = input.type === "password";
    input.type = tampil ? "text" : "password";
    b.textContent = tampil ? "Sembunyikan" : "Lihat";
  }),
);

$("#formAdmin").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const btn = f.querySelector("button[type=submit]");
  btn.disabled = true;
  pesan("");
  try {
    await Auth.signIn(f.elements.email.value.trim(), f.elements.password.value);
    const p = await Auth.profile();
    // Bukan admin: keluarkan lagi dan beri pesan umum (tidak membocorkan bahwa akunnya ada)
    if (!p || p.role !== "admin") {
      await Auth.signOut();
      throw new Error("invalid login");
    }
    if (mascot) {
      mascot.triggerSuccess(0);
      await new Promise((r) => setTimeout(r, 900));
    }
    location.replace(TUJUAN);
  } catch (err) {
    const m = ((err && err.message) || "").toLowerCase();
    if (m.includes("rate limit")) pesan("Terlalu banyak percobaan. Coba lagi beberapa saat lagi.");
    else pesan("Email atau password salah.");
  } finally {
    btn.disabled = false;
  }
});

// Admin yang sudah login langsung diarahkan ke dashboard admin
Auth.profile().then((p) => {
  if (p && p.role === "admin") location.replace(TUJUAN);
});
