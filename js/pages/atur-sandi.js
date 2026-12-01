// Halaman tujuan tautan "lupa password" dari email.
// Supabase membaca token dari tautan (bagian # pada alamat) dan membuat sesi sementara;
// dengan sesi itu pengguna boleh mengganti password, tanpa perlu tahu password lamanya.

const $ = (s) => document.querySelector(s);

// Maskot interaktif (js/core/mascot.js): menutup mata saat mengisi password
const mascot =
  window.MascotLoginController && document.querySelector("#mascotStage")
    ? new MascotLoginController("#mascotStage")
    : null;
if (mascot) {
  document.querySelectorAll("#formSandi input[type=password]").forEach((i) => {
    const t = i.nextElementSibling;
    mascot.bindPassword(i, t && t.classList.contains("pw-toggle") ? t : null, { toggleSelf: false });
  });
}

function pesan(teks, jenis = "error") {
  const el = $("#msg");
  el.textContent = teks;
  el.className = "auth-msg " + jenis;
  el.hidden = !teks;
  if (mascot && teks && jenis === "error") mascot.triggerError();
}

function terjemah(err) {
  const m = ((err && err.message) || "").toLowerCase();
  if (m.includes("different from the old") || m.includes("same password"))
    return "Password baru harus berbeda dari password lama.";
  if (m.includes("at least 6")) return "Password minimal 6 karakter.";
  if (m.includes("session") || m.includes("not authenticated"))
    return "Tautan sudah tidak berlaku. Minta tautan baru.";
  return "Terjadi kesalahan: " + ((err && err.message) || "coba lagi.");
}

let formTampil = false;
function tampilForm() {
  if (formTampil) return;
  formTampil = true;
  $("#formSandi").hidden = false;
  $("#linkMinta").hidden = true;
  pesan("");
}
function tautanGagal() {
  if (formTampil) return;
  $("#formSandi").hidden = true;
  $("#linkMinta").hidden = false;
  pesan("Tautan ini tidak valid atau sudah kedaluwarsa. Minta tautan baru untuk membuat password.");
}

// Sesi dari tautan dibuat Supabase beberapa saat setelah halaman terbuka
db.auth.onAuthStateChange((event, sesi) => {
  if (sesi && (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN" || event === "INITIAL_SESSION")) tampilForm();
});

// Tautan yang rusak/kedaluwarsa membawa error pada alamat (mis. #error_code=otp_expired)
if (/error(_code|_description)?=/.test(location.hash + location.search)) {
  tautanGagal();
} else {
  Auth.session().then((s) => (s ? tampilForm() : setTimeout(tautanGagal, 2500)));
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

$("#formSandi").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const baru = f.elements.password.value;
  if (baru !== f.elements.ulang.value) return pesan("Kedua password tidak sama.");
  const tombol = f.querySelector("button[type=submit]");
  tombol.disabled = true;
  pesan("");
  try {
    await Auth.ubahSandi(baru);
    await Auth.signOut(); // keluar dulu agar pengguna masuk dengan password baru lewat tab yang sesuai perannya
    if (mascot) {
      mascot.triggerSuccess(0);
      await new Promise((r) => setTimeout(r, 900));
    }
    location.replace("masuk.html?reset=1");
  } catch (err) {
    pesan(terjemah(err));
    tombol.disabled = false;
  }
});