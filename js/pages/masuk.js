const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);

// Maskot interaktif (js/core/mascot.js): menutup mata saat mengisi password, melirik saat mengisi
// email/nama, dan bereaksi pada hasil masuk atau daftar.
const mascot =
  window.MascotLoginController && document.querySelector("#mascotStage")
    ? new MascotLoginController("#mascotStage")
    : null;
if (mascot) {
  document.querySelectorAll(".auth-form input:not([type=password])").forEach((i) => mascot.bindEmail(i));
  document.querySelectorAll(".auth-form input[type=password]").forEach((i) => {
    const t = i.nextElementSibling; // tombol Lihat/Sembunyikan (ditangani kode di bawah)
    mascot.bindPassword(i, t && t.classList.contains("pw-toggle") ? t : null, { toggleSelf: false });
  });
}

// Tujuan setelah login: hanya nama file .html lokal (mencegah pengalihan ke situs lain)
const nextParam = params.get("next") || "";
const nextValid = /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(nextParam);

// Satu halaman untuk dua peran: "pencari" (awal) atau "pemilik". Bisa dibuka langsung
// sebagai pemilik lewat masuk.html?peran=pemilik
let peran = params.get("peran") === "pemilik" ? "pemilik" : "pencari";
// true  = lupa password TANPA email (mode demo presentasi; butuh database/06_reset_sandi_demo.sql)
// false = lupa password lewat tautan email (butuh SMTP sendiri di Supabase)
const RESET_TANPA_EMAIL = true;
let tab = "masuk"; // "masuk", "daftar", atau "lupa" (lupa password)

// Tujuan setelah login: "next" bila ada, jika tidak sesuai peran akun
function tujuan(role) {
  if (nextValid) return nextParam;
  if (role === "pemilik") return "dashboard.html";
  if (role === "admin") return "admin.html";
  return "index.html";
}

function pesan(teks, jenis = "error") {
  const el = $("#msg");
  el.textContent = teks;
  el.className = "auth-msg " + jenis;
  el.hidden = !teks;
  if (mascot && teks) (jenis === "error" ? mascot.triggerError() : mascot.triggerSuccess());
}

// Judul dan keterangan di atas formulir untuk tiap peran dan mode
const JUDUL = {
  pemilik: {
    masuk: [
      "Masuk ke dashboard pemilik",
      "Kelola kos, kamar, dan harga Anda di satu tempat.",
    ],
    daftar: [
      "Daftar sebagai pemilik kos",
      "Buat akun pemilik untuk mulai memasang kos Anda.",
    ],
    lupa: [
      "Lupa password?",
      RESET_TANPA_EMAIL
        ? "Masukkan email dan nama lengkap akun pemilik Anda, lalu buat password baru."
        : "Masukkan email akun pemilik Anda. Kami kirim tautan untuk membuat password baru.",
    ],
  },
  pencari: {
    masuk: [
      "Selamat datang kembali!",
      "Masuk untuk menyimpan favorit dan menghubungi pemilik kos.",
    ],
    daftar: [
      "Buat akun baru",
      "Daftar gratis untuk mulai menyimpan kos favorit Anda.",
    ],
    lupa: [
      "Lupa password?",
      RESET_TANPA_EMAIL
        ? "Masukkan email dan nama lengkap akun Anda, lalu buat password baru."
        : "Masukkan email akun Anda. Kami kirim tautan untuk membuat password baru.",
    ],
  },
};

function setTab(nama) {
  tab = nama;
  if (mascot) mascot.setState("idle");
  $("#authTitle").textContent = JUDUL[peran][nama][0];
  $("#authSub").textContent = JUDUL[peran][nama][1];
  $("#formMasuk").hidden = nama !== "masuk";
  $("#formDaftar").hidden = nama !== "daftar";
  $("#formLupa").hidden = nama !== "lupa" || RESET_TANPA_EMAIL;
  $("#formLupaDemo").hidden = nama !== "lupa" || !RESET_TANPA_EMAIL;
  pesan("");
}

// Ganti peran. Atribut data-peran memicu animasi geser (CSS); teks formulir diganti
// di tengah animasi, saat kotak formulir sedang memudar.
let timerGanti;
function setPeran(baru, animasi = true) {
  if (baru === peran && document.body.dataset.peran === baru) return;
  peran = baru;
  document.body.dataset.peran = baru;
  document.querySelectorAll(".role-btn").forEach((b) =>
    b.setAttribute("aria-selected", b.dataset.peran === baru),
  );
  const ganti = () => {
    document.body.dataset.isi = baru;
    setTab(tab);
    $("#authBox").classList.remove("fading");
  };
  clearTimeout(timerGanti);
  if (!animasi) return ganti();
  $("#authBox").classList.add("fading");
  timerGanti = setTimeout(ganti, 250);
}

function terjemah(err) {
  const m = ((err && err.message) || "").toLowerCase();
  if (m.includes("salah-tab-pencari"))
    return "Akun ini terdaftar sebagai pencari kos. Pilih tab Pencari Kos di atas untuk masuk.";
  if (m.includes("salah-tab-admin")) return "Email atau password salah.";
  if (m.includes("salah-tab-pemilik"))
    return "Akun ini terdaftar sebagai pemilik kos. Pilih tab Pemilik Kos di atas untuk masuk.";
  if (m.includes("invalid login")) return "Email atau password salah.";
  if (m.includes("email not confirmed"))
    return "Email belum dikonfirmasi. Cek kotak masuk email Anda.";
  if (m.includes("already registered"))
    return "Email ini sudah terdaftar. Silakan masuk.";
  if (m.includes("tidak cocok")) return err.message;
  if (m.includes("at least 6") || m.includes("minimal 6")) return "Password minimal 6 karakter.";
  if (m.includes("not authorized"))
    return "Email ini belum diizinkan oleh layanan email bawaan Supabase (mode pengembangan). Gunakan email anggota tim Supabase, atau atur SMTP kustom.";
  if (m.includes("only request this after"))
    return "Tunggu sekitar 1 menit sebelum meminta tautan lagi.";
  if (m.includes("rate limit"))
    return "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.";
  return "Terjadi kesalahan: " + ((err && err.message) || "coba lagi.");
}

// Kirim form dengan tombol dinonaktifkan selama proses
async function kirim(form, aksi) {
  const btn = form.querySelector("button[type=submit]");
  btn.disabled = true;
  pesan("");
  try {
    await aksi();
  } catch (err) {
    pesan(terjemah(err));
  } finally {
    btn.disabled = false;
  }
}

document
  .querySelectorAll(".auth-tab")
  .forEach((t) => t.addEventListener("click", () => setTab(t.dataset.tab)));

// Tombol Lihat/Sembunyikan password
document.querySelectorAll(".pw-toggle").forEach((b) =>
  b.addEventListener("click", () => {
    const input = b.previousElementSibling; // kolom password di sebelahnya
    const tampil = input.type === "password";
    input.type = tampil ? "text" : "password";
    b.textContent = tampil ? "Sembunyikan" : "Lihat";
  }),
);

$("#formMasuk").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  kirim(f, async () => {
    await Auth.signIn(f.elements.email.value.trim(), f.elements.password.value);
    const p = await Auth.profile();
    // Tiap tab hanya untuk perannya: akun pencari tidak bisa masuk lewat tab Pemilik, dan
    // sebaliknya. Admin punya halaman sendiri (masuk-admin.html), jadi di sini ditolak.
    if (p && p.role !== peran) {
      await Auth.signOut();
      throw new Error("salah-tab-" + p.role);
    }
    if (mascot) {
      mascot.triggerSuccess(0); // maskot senang sebentar sebelum pindah halaman
      await new Promise((r) => setTimeout(r, 900));
    }
    location.replace(tujuan(p && p.role));
  });
});

// Lupa password: kirim tautan reset ke email. Pesannya sengaja sama untuk email terdaftar maupun
// tidak, agar orang lain tidak bisa menebak email siapa saja yang punya akun.
$("#formLupa").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  kirim(f, async () => {
    await Auth.kirimResetSandi(f.elements.email.value.trim());
    pesan(
      "Jika email itu terdaftar, tautan untuk membuat password baru sudah dikirim. Cek kotak masuk dan folder spam.",
      "ok",
    );
  });
});

// Lupa password mode demo: ganti password langsung, tanpa email
$("#formLupaDemo").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  if (f.elements.password.value !== f.elements.ulang.value) {
    pesan("Kedua password baru tidak sama.");
    return;
  }
  kirim(f, async () => {
    const email = f.elements.email.value.trim();
    const ok = await Auth.resetSandiDemo(email, f.elements.nama.value.trim(), f.elements.password.value);
    if (!ok) throw new Error("Email atau nama lengkap tidak cocok dengan akun mana pun.");
    f.reset();
    setTab("masuk");
    $("#formMasuk").elements.email.value = email;
    $("#formMasuk").elements.password.focus();
    pesan("Password berhasil diubah. Silakan masuk dengan password baru.", "ok");
  });
});

$("#formDaftar").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  kirim(f, async () => {
    const data = await Auth.signUp({
      nama: f.elements.nama.value.trim(),
      email: f.elements.email.value.trim(),
      password: f.elements.password.value,
      noTelepon: f.elements.telepon.value.trim(),
      pemilik: peran === "pemilik", // daftar lewat mode pemilik = akun pemilik
    });
    // Jika konfirmasi email dimatikan, Supabase langsung membuat sesi. Kita keluarkan lagi
    // agar pengguna masuk sendiri lewat tab Masuk.
    const email = f.elements.email.value.trim();
    if (data.session) await Auth.signOut();
    setTab("masuk");
    $("#formMasuk").elements.email.value = email;
    $("#formMasuk").elements.password.focus();
    pesan(
      data.session
        ? "Pendaftaran berhasil. Silakan masuk dengan akun Anda."
        : "Pendaftaran berhasil. Kami mengirim email konfirmasi. Buka email Anda, lalu masuk di sini.",
      "ok",
    );
  });
});

// Sudah login: tidak perlu melihat halaman ini
// Pilihan peran + keadaan awal (tanpa animasi saat halaman dibuka)
document.querySelectorAll(".role-btn").forEach((b) =>
  b.addEventListener("click", () => setPeran(b.dataset.peran)),
);
setPeran(peran, false);
// Dibuka dari tautan lain: ?lupa=1 langsung ke form lupa password; ?reset=1 setelah password diganti
if (params.get("lupa")) setTab("lupa");
if (params.get("reset")) pesan("Password berhasil diubah. Silakan masuk dengan password baru.", "ok");
requestAnimationFrame(() => $("#authCard").classList.add("ready")); // nyalakan transisi setelah tampilan awal

Auth.profile().then((p) => {
  if (p) location.replace(tujuan(p.role));
});