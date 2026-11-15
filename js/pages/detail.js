const $ = (s) => document.querySelector(s);
const id = new URLSearchParams(location.search).get("id");

const BM = {
  Dapur: "soup_kitchen",
  "Parkir motor": "two_wheeler",
  "Parkir mobil": "directions_car",
  "Mesin cuci": "local_laundry_service",
  Laundry: "local_laundry_service",
  "Ruang tamu": "chair",
  "Ruang santai": "weekend",
  "Ruang belajar": "menu_book",
  Jemuran: "dry_cleaning",
  "Kamar mandi luar": "bathtub",
};
const bIcon = (f) => BM[f] || "check_circle";

const facBox = (name, ic) =>
  `<div class="fbox"><div class="ic">${icon(ic)}</div><span>${name}</span></div>`;
const ruleLi = (t) =>
  `<li class="rule">${icon("task_alt")}<span>${t}</span></li>`;
const nb = (ic, t, d) =>
  `<div class="nb"><div class="ic">${icon(ic)}</div><div><span class="t">${t}</span><span class="d">${d}</span></div></div>`;

function updateFavUI(k) {
  const on = Fav.has(k.id);
  $("#favTop").classList.toggle("on", on);
  $("#favTop").innerHTML = icon("favorite");
  const band = $("#favBand");
  band.className = "favband " + (on ? "on" : "off");
  band.innerHTML = on
    ? icon("favorite") + "Tersimpan di Favorit"
    : icon("favorite_border") + "Simpan ke Favorit";
  $("#favCount").textContent = Fav.get().length;
}

// ---------- Rating & ulasan ----------
// Deret 5 bintang (n terisi). Teks dari pengguna selalu di-escape dengan esc() sebelum ditempel.
const bintangHtml = (n) =>
  [1, 2, 3, 4, 5].map((i) => `<span class="material-symbols-outlined bt ${i <= n ? "on" : ""}">star</span>`).join("");

async function mulaiUlasan(k) {
  const profil = await Auth.profile().catch(() => null); // null = belum login
  let daftar = [];
  let pilih = 0; // bintang yang dipilih di form
  let semua = false; // false = tampilkan 5 ulasan pertama
  const BATAS = 5;

  const pesan = (teks, jenis = "error") => {
    const el = $("#ulPesan");
    el.textContent = teks;
    el.className = "ul-pesan " + jenis;
    el.hidden = !teks;
  };
  const setPilih = (n) => {
    pilih = n;
    document.querySelectorAll(".ul-star").forEach((b) => {
      const on = +b.dataset.bintang <= n;
      b.classList.toggle("on", on);
      b.setAttribute("aria-checked", +b.dataset.bintang === n);
    });
  };

  // Hanya pencari kos yang boleh menulis. Pemilik dan admin melihat catatan, bukan form.
  const bolehTulis = !profil || profil.role === "pencari";
  $("#ulForm").hidden = !bolehTulis;
  if (!bolehTulis) {
    $("#ulCatatan").hidden = false;
    $("#ulCatatan").textContent =
      profil.role === "pemilik" ? "Akun pemilik kos tidak dapat memberi rating atau ulasan." : "Akun admin tidak dapat memberi ulasan, tetapi dapat menghapus ulasan yang melanggar.";
  }

  // Menggambar ulang ringkasan, daftar ulasan, dan tulisan rating di bagian atas halaman
  function gambar() {
    const r = Ulasan.ringkas(daftar);
    $("#rateBadge").innerHTML = r.n
      ? `${icon("star")} ${r.rata} <span style="font-weight:400">/ 5.0 · ${r.n} ulasan</span>`
      : `${icon("star")} Belum ada rating`;
    $("#factRating").textContent = r.n ? `${r.rata} / 5.0` : "Belum ada";

    $("#ulRingkas").innerHTML = r.n
      ? `<div class="ul-ringkas"><div class="ul-skor"><b>${r.rata}</b><div class="ul-bintang">${bintangHtml(Math.round(r.rata))}</div><small>${r.n} ulasan</small></div>
          <div class="ul-sebaran">${[5, 4, 3, 2, 1].map((i) => `<div><span>${i}</span><div class="ul-trek"><i style="width:${(r.sebaran[i] / r.n) * 100}%"></i></div><em>${r.sebaran[i]}</em></div>`).join("")}</div></div>`
      : `<div class="ul-kosong">${icon("reviews")}<p><b>Belum ada rating</b><br>Belum ada pengguna yang memberikan rating atau komentar untuk kos ini. Jadilah yang pertama!</p></div>`;

    const tampil = semua ? daftar : daftar.slice(0, BATAS);
    $("#ulDaftar").innerHTML = r.n
      ? `<ul class="ul-list">${tampil
          .map((u) => {
            const milikSaya = profil && u.user_id === profil.id;
            const bisaHapus = milikSaya || (profil && profil.role === "admin");
            const diubah = new Date(u.diubah_pada) - new Date(u.dibuat_pada) > 60000;
            return `<li class="ul-item">
              <span class="ul-avatar">${esc(String(u.nama).charAt(0).toUpperCase())}</span>
              <div class="ul-isi">
                <div class="ul-atas"><b>${esc(u.nama)}${milikSaya ? ' <span class="ul-saya">Anda</span>' : ""}</b>
                  <span class="ul-bintang">${bintangHtml(u.bintang)}</span></div>
                <small>${Ulasan.tanggal(u.dibuat_pada)}${diubah ? " · diubah" : ""}</small>
                ${u.komentar ? `<p>${esc(u.komentar)}</p>` : ""}
                ${bisaHapus && !milikSaya ? `<button type="button" class="ul-hapus" data-hapus="${u.id}">Hapus ulasan</button>` : ""}
              </div></li>`;
          })
          .join("")}</ul>
        ${daftar.length > BATAS && !semua ? `<button type="button" class="ul-lagi" id="ulLagi">Tampilkan semua ${daftar.length} ulasan</button>` : ""}`
      : "";

    // Isi form dengan ulasan milik sendiri bila ada (untuk diperbarui)
    const saya = profil && daftar.find((u) => u.user_id === profil.id);
    $("#ulJudul").textContent = saya ? "Ulasan Anda (bisa diperbarui)" : "Beri rating untuk kos ini";
    $("#ulKirim").textContent = saya ? "Perbarui ulasan" : "Kirim ulasan";
    $("#ulHapusSaya").hidden = !saya;
  }

  async function muatUlang(isiForm) {
    daftar = await Ulasan.daftar(k.id);
    const saya = profil && daftar.find((u) => u.user_id === profil.id);
    if (isiForm) {
      setPilih(saya ? saya.bintang : 0);
      $("#ulKomentar").value = saya ? saya.komentar : "";
      $("#ulHitung").textContent = `${$("#ulKomentar").value.length} / 500`;
    }
    gambar();
  }

  // Pilih bintang
  $("#ulForm").addEventListener("click", (e) => {
    const b = e.target.closest(".ul-star");
    if (b) setPilih(+b.dataset.bintang); // pengguna belum login sudah dialihkan oleh penjaga di auth.js
  });
  $("#ulKomentar").addEventListener("input", (e) => {
    $("#ulHitung").textContent = `${e.target.value.length} / 500`;
  });

  // Kirim ulasan
  $("#ulForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!profil) return keHalamanMasuk(); // cadangan bila penjaga klik terlewat (mis. tombol Enter)
    if (!pilih) return pesan("Pilih jumlah bintang terlebih dahulu.");
    const tombol = $("#ulKirim");
    tombol.disabled = true;
    pesan("");
    try {
      await Ulasan.kirim(k.id, pilih, $("#ulKomentar").value);
      await muatUlang(false);
      pesan("Ulasan Anda tersimpan. Terima kasih!", "ok");
    } catch (err) {
      pesan((err && err.message) || "Gagal menyimpan ulasan. Coba lagi.");
    } finally {
      tombol.disabled = false;
    }
  });

  // Hapus ulasan sendiri
  $("#ulHapusSaya").addEventListener("click", async () => {
    const saya = daftar.find((u) => profil && u.user_id === profil.id);
    if (!saya || !confirm("Hapus ulasan Anda untuk kos ini?")) return;
    try {
      await Ulasan.hapus(saya.id);
      await muatUlang(true);
      pesan("Ulasan dihapus.", "ok");
    } catch (err) {
      pesan((err && err.message) || "Gagal menghapus ulasan.");
    }
  });

  // Hapus ulasan orang lain (admin) dan tombol "Tampilkan semua"
  $("#ulDaftar").addEventListener("click", async (e) => {
    if (e.target.closest("#ulLagi")) {
      semua = true;
      return gambar();
    }
    const h = e.target.closest("[data-hapus]");
    if (!h || !confirm("Hapus ulasan ini?")) return;
    try {
      await Ulasan.hapus(Number(h.dataset.hapus));
      await muatUlang(false);
    } catch (err) {
      alert((err && err.message) || "Gagal menghapus ulasan.");
    }
  });

  try {
    await muatUlang(true);
  } catch {
    $("#ulRingkas").innerHTML = '<p class="muted">Ulasan belum dapat dimuat.</p>';
  }
}

getAllKos()
  .then((data) => {
    const k = data.find((x) => x.id === id);
    $("#favCount").textContent = Fav.get().length;
    if (!k) {
      $("#app").innerHTML =
        '<p class="muted" style="padding:24px 0">Kos tidak ditemukan. <a href="index.html">Kembali ke beranda</a></p>';
      return;
    }
    document.title = k.nama + " – RuangNyaman";

        // Foto asli kos (urutan pertama = foto utama)
    const imgs = k.galeri.length ? k.galeri : [k.gambarUtama];
    const dTugu = km(k, TUGU).toFixed(1);
    const semuaFasilitas = [
      ...k.fasilitas.map((f) => [f, AM[f] || "check_circle"]),
      ...k.bersama.map((f) => [f, bIcon(f)]),
    ];

    const desc =
      `${k.nama} adalah kos ${k.tipe.toLowerCase()} yang berlokasi di ${area(k)}, Surabaya, ${k.jarakTerdekat.toLowerCase()}. ` +
      `Saat ini tersedia ${k.sisaKamar} kamar, dilengkapi ${k.fasilitas.slice(0, 3).join(", ")}, serta fasilitas bersama seperti ${k.bersama.slice(0, 2).join(" dan ")}.`;

    $("#app").innerHTML = `
    <nav class="crumb">
      <a href="index.html">Beranda</a><span class="sep">/</span>
      <a href="cari.html">Surabaya</a><span class="sep">/</span>
      <a href="cari.html?q=${encodeURIComponent(area(k))}">${area(k)}</a><span class="sep">/</span>
      <span class="cur">${k.nama}</span>
    </nav>

    <section class="gal ${imgs.length === 1 ? "gal-single" : ""}">
      <div class="gal-main" id="openGal0"><img src="${imgs[0]}" alt="${k.nama}"></div>
      ${imgs.length > 1 ? `<div class="gal-sub" style="grid-template-columns:repeat(${imgs.length > 2 ? 2 : 1},1fr)">${imgs.slice(1, 3).map((s, i) => `<div class="thumb" id="openGal${i + 1}"><img src="${s}" alt=""></div>`).join("")}</div>` : ""}
    </section>

    <div class="layout"><div class="col">

      <div class="card">
        <div class="top-row">
          <div class="tags"><span class="tag tag-gender">${icon("group")} Kos ${k.tipe}</span></div>
          <div class="acts">
            <button class="iconbtn" id="shareBtn" aria-label="Bagikan tautan">${icon("share")}</button>
            <button class="iconbtn fav" id="favTop" aria-label="Simpan ke favorit"></button>
          </div>
        </div>
        <h1>${k.nama}</h1>
        <p class="addr">${icon("location_on")}<span>${k.alamat}</span></p>
        <div class="trust"><span class="ratebadge" id="rateBadge">${icon("star")} ${k.rating > 0 ? `${k.rating} <span style="font-weight:400">/ 5.0</span>` : "Belum ada rating"}</span></div>
      </div>

      <div class="facts">
        <div class="fact"><div class="lbl">Tipe Kos</div><div class="val">${k.tipe}</div></div>
        <div class="fact"><div class="lbl">Sisa Kamar</div><div class="val" style="color:var(--p)">${k.sisaKamar} Kamar</div></div>
        <div class="fact"><div class="lbl">Rating</div><div class="val" id="factRating">${k.rating > 0 ? `${k.rating} / 5.0` : "Belum ada"}</div></div>
        <div class="fact"><div class="lbl">Jarak Terdekat</div><div class="val">${k.jarakTerdekat}</div></div>
      </div>

      <div class="card">
        <div class="chead"><div><h2>Fasilitas Hunian</h2><p class="sub">Fasilitas kamar dan fasilitas bersama</p></div>
          <span class="count-pill">${semuaFasilitas.length} Fasilitas</span></div>
        <div class="fgrid">${semuaFasilitas.map(([n, ic]) => facBox(n, ic)).join("")}</div>
      </div>

      <div class="card">
        <h2 style="margin-bottom:12px">Deskripsi Kos</h2>
        <div class="desc"><p>${desc}</p>
          <div class="hl">${icon("near_me")}<p>Berjarak ${k.jarakTerdekat.toLowerCase()}, serta sekitar ${dTugu} km dari Tugu Pahlawan (pusat Kota Surabaya).</p></div>
        </div>
      </div>

      <div class="card">
        <h2 style="margin-bottom:12px">Tata Tertib &amp; Peraturan Kos</h2>
        <ul class="rules">${k.aturan.map(ruleLi).join("")}</ul>
      </div>

      <div class="card">
        <div class="chead"><div><h2>Lokasi</h2><p class="sub">${k.alamat}</p></div>
          <a class="maplink" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${k.lat},${k.lng}">Buka di Google Maps ${icon("open_in_new")}</a></div>
        <div id="dmap"></div>
        <div class="nearby">${nb("school", "Lokasi kos", k.jarakTerdekat)}${nb("location_city", "Tugu Pahlawan", dTugu + " km")}</div>
      </div>

      <div class="card" id="ulasan">
        <div class="chead"><div><h2>Rating &amp; Ulasan</h2><p class="sub">Dari pengguna RuangNyaman</p></div></div>
        <div id="ulRingkas"></div>
        <form class="ul-form" id="ulForm" novalidate>
          <p class="ul-judul" id="ulJudul">Beri rating untuk kos ini</p>
          <div class="ul-pick" role="radiogroup" aria-label="Rating bintang">
            ${[1, 2, 3, 4, 5].map((i) => `<button type="button" class="ul-star" role="radio" aria-checked="false" aria-label="${i} bintang" data-bintang="${i}" data-butuh-login>${icon("star")}</button>`).join("")}
          </div>
          <textarea id="ulKomentar" rows="3" maxlength="500" placeholder="Ceritakan pengalaman Anda tentang kos ini (opsional)" data-butuh-login></textarea>
          <div class="ul-bar">
            <small id="ulHitung">0 / 500</small>
            <span class="ul-aksi">
              <button type="button" class="ul-hapus" id="ulHapusSaya" hidden>Hapus ulasan saya</button>
              <button type="submit" class="ul-kirim" id="ulKirim" data-butuh-login>Kirim ulasan</button>
            </span>
          </div>
          <p class="ul-pesan" id="ulPesan" role="alert" hidden></p>
        </form>
        <p class="ul-catatan" id="ulCatatan" hidden></p>
        <div id="ulDaftar"></div>
      </div>

    </div>

    <aside><div class="book">
      <button class="favband" id="favBand"></button>
      <div class="pricebox">
        <span class="pcap">Mulai Dari</span>
        <div class="pflex"><span class="pval" id="priceVal">${rp(k.hargaBulanan)}</span><span class="psub" id="priceUnit">/ bulan</span></div>
        <p class="pnote">${icon("check_circle")}Belum termasuk deposit</p>
      </div>
      <div>
        <label class="pcap" style="display:block;margin-bottom:6px">Pilih Rincian Harga</label>
        <div class="tabs" id="tabs">
          <button class="tab active" data-p="${k.hargaBulanan}" data-u="/ bulan">Bulanan<br><small>${rp(k.hargaBulanan)}</small></button>
          <button class="tab" data-p="${k.hargaBulanan * 11}" data-u="/ tahun (hemat 1 bln)">Tahunan<br><small>${rp(k.hargaBulanan * 11)}</small></button>
        </div>
      </div>
      <div class="roombox">${icon("door_front")}<div><b>Sisa ${k.sisaKamar} Kamar Tersedia</b><small>Segera hubungi pengelola untuk survei lokasi</small></div></div>
      <div class="pricelist"><span>Deposit: <b>${rp(k.hargaBulanan / 2)}</b></span><span>Listrik &amp; air: <b>Sesuai pemakaian</b></span></div>
      <a class="btn btn-wa" target="_blank" rel="noopener" href="${waLink(k)}">${icon("chat")}Hubungi via WhatsApp</a>
      <a class="btn btn-out" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${k.lat},${k.lng}">${icon("map")}Buka di Google Maps</a>
    </div></aside>
    </div>`;

    // Galeri (lightbox sederhana)
    $("#dlgImgs").innerHTML = imgs
      .map(
        (s) => `<img src="${s}" alt="" style="width:100%;border-radius:10px">`,
      )
      .join("");
    document.querySelectorAll('[id^="openGal"]').forEach((el) =>
      el.addEventListener("click", () => $("#dlg").showModal()),
    );
    $("#dlgClose").addEventListener("click", () => $("#dlg").close());

    // Favorit (pita status di atas kartu, sinkron dengan tombol hati di judul)
    updateFavUI(k);
    const toggleFav = () => {
      Fav.toggle(k.id);
      updateFavUI(k);
    };
    $("#favTop").addEventListener("click", toggleFav);
    $("#favBand").addEventListener("click", toggleFav);

    // Bagikan tautan
    $("#shareBtn").addEventListener("click", () => {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(location.href);
      const b = $("#shareBtn");
      b.innerHTML = icon("check");
      setTimeout(() => (b.innerHTML = icon("share")), 1500);
    });

    // Tab harga
    $("#tabs").addEventListener("click", (e) => {
      const b = e.target.closest(".tab");
      if (!b) return;
      document
        .querySelectorAll("#tabs .tab")
        .forEach((t) => t.classList.remove("active"));
      b.classList.add("active");
      $("#priceVal").textContent = rp(+b.dataset.p);
      $("#priceUnit").textContent = b.dataset.u;
    });

    mulaiUlasan(k);

    // Peta lokasi
    // Di HP, peta tidak boleh "menangkap" geseran jari, kalau tidak halaman
    // jadi tidak bisa di-scroll saat jari mendarat di atas peta.
    const map = L.map("dmap", {
      dragging: !L.Browser.mobile, // geser peta dengan 1 jari: hanya di desktop
      tap: !L.Browser.mobile, // fitur tap bawaan Leaflet untuk perangkat sentuh lama
    }).setView([k.lat, k.lng], 16);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; kontributor OpenStreetMap",
    }).addTo(map);
    L.marker([k.lat, k.lng]).addTo(map).bindPopup(k.nama).openPopup();
  })
  .catch(() => {
    $("#app").innerHTML =
      '<p class="muted" style="padding:24px 0">Data gagal dimuat. Jalankan lewat Live Server.</p>';
  });