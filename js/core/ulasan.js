// Data ulasan (rating + komentar) dari Supabase.
// Membaca ulasan boleh siapa saja; menulis dan menghapus lewat fungsi database
// kirim_ulasan / hapus_ulasan yang memeriksa login, peran, dan kepemilikan di sisi server.

const Ulasan = {
  // Semua ulasan sebuah kos, yang terbaru di atas
  async daftar(kosId) {
    const { data, error } = await db
      .from("ulasan")
      .select("id, user_id, nama, bintang, komentar, dibuat_pada, diubah_pada")
      .eq("kos_id", Number(kosId))
      .order("dibuat_pada", { ascending: false });
    if (error) throw error;
    return data || [];
  },

  // Simpan ulasan baru, atau perbarui ulasan milik sendiri (satu pengguna satu ulasan per kos)
  async kirim(kosId, bintang, komentar) {
    const { data, error } = await db.rpc("kirim_ulasan", {
      p_kos_id: Number(kosId),
      p_bintang: bintang,
      p_komentar: komentar,
    });
    if (error) throw error;
    return data;
  },

  async hapus(id) {
    const { error } = await db.rpc("hapus_ulasan", { p_id: id });
    if (error) throw error;
  },

  // Ringkasan dari daftar ulasan: jumlah, rata-rata (1 desimal), dan sebaran per bintang
  ringkas(daftar) {
    const n = daftar.length;
    const sebaran = [0, 0, 0, 0, 0, 0]; // indeks 1..5 dipakai
    daftar.forEach((u) => sebaran[u.bintang]++);
    const rata = n ? Math.round((daftar.reduce((s, u) => s + u.bintang, 0) / n) * 10) / 10 : 0;
    return { n, rata, sebaran };
  },

  tanggal(iso) {
    return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
  },
};