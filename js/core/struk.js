// Struk (bukti pembayaran): tampilan di layar dan unduhan gambar PNG.
// Data struk: { kode, nama_kos, nama_pemilik, bulan, nominal, dibayar_pada, aktif_sampai }
// Dipakai di halaman bayar (HP) dan dashboard pemilik, jadi file ini tidak bergantung pada file lain.

const Struk = {
  rp: (n) => "Rp " + Number(n).toLocaleString("id-ID"),
  tgl: (iso) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
  jam: (iso) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }).replace(".", ":") + " WIB",

  // Baris-baris rincian [label, nilai], dipakai oleh tampilan layar dan gambar PNG
  baris(d) {
    return [
      ["Kode transaksi", d.kode],
      ["Tanggal bayar", Struk.tgl(d.dibayar_pada)],
      ["Waktu", Struk.jam(d.dibayar_pada)],
      ["Kos", d.nama_kos],
      ["Pemilik", d.nama_pemilik || "-"],
      ["Biaya publikasi", d.bulan + " bulan"],
      ["Metode", "QR (simulasi)"],
      ["Tayang sampai", Struk.tgl(d.aktif_sampai)],
    ];
  },

  // Tampilan struk di layar. Teks dari pengguna di-escape lewat fungsi lokal esc2.
  html(d) {
    const esc2 = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    return `<div class="struk">
      <div class="struk-kepala"><img src="img/logo.png" alt="" width="30" height="30"><b>Ruang<span>Nyaman</span></b></div>
      <p class="struk-judul">Bukti Pembayaran</p>
      <p class="struk-lunas"><span class="material-symbols-outlined" style="font-variation-settings:'FILL' 1">check_circle</span>LUNAS</p>
      <p class="struk-total">${Struk.rp(d.nominal)}</p>
      <dl class="struk-rinci">${Struk.baris(d).map(([a, b]) => `<div><dt>${esc2(a)}</dt><dd>${esc2(b)}</dd></div>`).join("")}</dl>
      <p class="struk-kaki">Struk ini dibuat otomatis oleh sistem. Pembayaran bersifat simulasi untuk keperluan prototipe, tidak ada uang sungguhan yang berpindah.</p>
    </div>`;
  },

  // Menggambar struk ke kanvas lalu mengunduhnya sebagai gambar PNG
  async unduh(d) {
    const L = 720; // lebar kanvas (piksel)
    const pad = 48;
    const baris = Struk.baris(d);
    const T = 356 + baris.length * 62 + 100; // tinggi kanvas menyesuaikan jumlah baris
    const skala = 2; // 2x agar tajam di layar HP
    const c = document.createElement("canvas");
    c.width = L * skala;
    c.height = T * skala;
    const g = c.getContext("2d");
    g.scale(skala, skala);
    const font = (w, s) => `${w} ${s}px Inter, system-ui, -apple-system, "Segoe UI", sans-serif`;
    if (document.fonts && document.fonts.ready) await document.fonts.ready;

    // Latar putih + pita hijau di atas
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, L, T);
    const grad = g.createLinearGradient(0, 0, L, 150);
    grad.addColorStop(0, "#00a86b");
    grad.addColorStop(1, "#006d43");
    g.fillStyle = grad;
    g.fillRect(0, 0, L, 150);

    // Logo (bila gagal dimuat, dilewati)
    let x = pad;
    try {
      const img = await new Promise((ok, gagal) => {
        const i = new Image();
        i.onload = () => ok(i);
        i.onerror = gagal;
        i.src = "img/logo.png";
      });
      // Logo hijau diberi alas putih supaya terbaca di atas pita hijau
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.roundRect(pad, 32, 54, 54, 14);
      g.fill();
      g.drawImage(img, pad + 7, 39, 40, 40);
      x = pad + 68;
    } catch {
      /* tanpa logo */
    }
    g.fillStyle = "#ffffff";
    g.textBaseline = "alphabetic";
    g.font = font(800, 30);
    g.fillText("RuangNyaman", x, 70);
    g.font = font(500, 18);
    g.fillStyle = "#d7f5e6";
    g.fillText("Bukti Pembayaran", pad, 122);

    // Tanda LUNAS dan nominal
    g.fillStyle = "#d8f7e7";
    const lw = 124;
    g.beginPath();
    g.roundRect(pad, 184, lw, 40, 20);
    g.fill();
    g.fillStyle = "#006d43";
    g.font = font(800, 18);
    g.fillText("✓ LUNAS", pad + 20, 211);

    g.fillStyle = "#121c2c";
    g.font = font(800, 54);
    g.fillText(Struk.rp(d.nominal), pad, 296);

    // Rincian: label di kiri, nilai di kanan (nilai panjang dipotong dengan "…")
    let y = 356;
    g.strokeStyle = "#dde5ef";
    g.lineWidth = 1;
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(pad, y - 28);
    g.lineTo(L - pad, y - 28);
    g.stroke();
    g.setLineDash([]);
    baris.forEach(([label, nilai]) => {
      g.font = font(500, 18);
      g.fillStyle = "#5a687c";
      g.textAlign = "left";
      g.fillText(label, pad, y);
      g.font = font(700, 19);
      g.fillStyle = "#121c2c";
      g.textAlign = "right";
      let t = String(nilai);
      const maks = L - pad * 2 - 190;
      while (g.measureText(t).width > maks && t.length > 4) t = t.slice(0, -2);
      if (t !== String(nilai)) t = t.trimEnd() + "…";
      g.fillText(t, L - pad, y);
      y += 62;
    });
    g.textAlign = "left";

    // Catatan kaki
    g.strokeStyle = "#dde5ef";
    g.setLineDash([6, 6]);
    g.beginPath();
    g.moveTo(pad, y - 26);
    g.lineTo(L - pad, y - 26);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#7a8798";
    g.font = font(400, 15);
    const catatan = "Struk ini dibuat otomatis oleh sistem. Pembayaran bersifat simulasi untuk keperluan prototipe, tidak ada uang sungguhan yang berpindah.";
    let baris2 = "";
    let yy = y + 8;
    catatan.split(" ").forEach((kata) => {
      if (g.measureText(baris2 + kata).width > L - pad * 2) {
        g.fillText(baris2.trim(), pad, yy);
        baris2 = "";
        yy += 24;
      }
      baris2 += kata + " ";
    });
    g.fillText(baris2.trim(), pad, yy);

    // Unduh
    const blob = await new Promise((ok) => c.toBlob(ok, "image/png"));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Struk-${d.kode}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
};