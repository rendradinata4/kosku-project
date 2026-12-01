/**
 * MascotLoginController
 * Lightweight zero-dependency controller to connect the SVG mascot
 * to any login form (email/username input, password input, visibility toggle, submit).
 *
 * Tambahan untuk RuangNyaman (API lama tetap jalan):
 *  - bindEmail(input)                      : maskot melirik mengikuti isi kolom teks/email
 *  - bindPassword(input, tombol, opsi)     : maskot menutup mata; saat password terlihat, maskot mengintip
 *      opsi.toggleSelf (default true)      : false bila tombol Lihat/Sembunyikan sudah ditangani kode lain
 *  Sehingga halaman dengan banyak form (masuk, daftar, lupa password) cukup memanggil keduanya per kolom.
 */
class MascotLoginController {
  constructor(stageEl, options = {}) {
    this.stage = typeof stageEl === 'string' ? document.querySelector(stageEl) : stageEl;
    if (!this.stage) return;

    this.head = this.stage.querySelector('.mascot-head');
    this.eyesTrack = this.stage.querySelector('.mascot-eyes-track');
    this.muzzle = this.stage.querySelector('.mascot-muzzle');

    this.emailInput = options.emailInput || null;
    this.passwordInput = options.passwordInput || null;
    this.togglePasswordBtn = options.togglePasswordBtn || null;
    this.form = options.form || null;

    this.state = 'idle';
    this.isPasswordVisible = false;
    this._statusTimer = null;
    this._targets = new Set(); // kolom/tombol yang dipantau; fokus di luar ini = maskot kembali idle

    this._bindEvents();
  }

  setState(nextState) {
    clearTimeout(this._statusTimer);
    this.state = nextState;
    this.stage.setAttribute('data-state', nextState);

    if (nextState !== 'email' && nextState !== 'peek') {
      this.resetGaze();
    }
  }

  /**
   * Moves the cat's eyes and slightly tilts its head toward (nx, ny) in range [-1, 1].
   */
  lookAt(nx, ny) {
    const cx = Math.max(-1, Math.min(1, nx));
    const cy = Math.max(-1, Math.min(1, ny));

    if (this.eyesTrack) {
      this.eyesTrack.style.transform = `translate(${(cx * 11).toFixed(1)}px, ${(cy * 7).toFixed(1)}px)`;
    }
    if (this.muzzle) {
      this.muzzle.style.transform = `translate(${(cx * 4).toFixed(1)}px, ${(cy * 2.5).toFixed(1)}px)`;
    }
    if (this.head && (this.state === 'email' || this.state === 'idle')) {
      this.head.style.transform = `rotate(${(cx * 3.5).toFixed(2)}deg) translate(${(cx * 3).toFixed(1)}px, ${(cy * 2).toFixed(1)}px)`;
    }
  }

  resetGaze() {
    if (this.eyesTrack) this.eyesTrack.style.transform = '';
    if (this.muzzle) this.muzzle.style.transform = '';
    if (this.head) this.head.style.transform = '';
  }

  triggerSuccess(durationMs = 2400) {
    this.setState('success');
    if (durationMs > 0) {
      this._statusTimer = setTimeout(() => this.setState('idle'), durationMs);
    }
  }

  triggerError(durationMs = 1500) {
    this.setState('error');
    if (durationMs > 0) {
      this._statusTimer = setTimeout(() => this.setState('idle'), durationMs);
    }
  }

  _lookAtTextProgress(input) {
    const len = input.value.length;
    const progress = Math.min(len / 26, 1);
    const nx = -0.85 + progress * 1.7;
    this.lookAt(nx, 0.45);
  }

  _isTarget(el) {
    return this._targets.has(el);
  }

  _idleIfFocusLeft(delay) {
    setTimeout(() => {
      if (!this._isTarget(document.activeElement)) this.setState('idle');
    }, delay);
  }

  /** Kolom email / teks biasa: maskot melirik mengikuti panjang teks. */
  bindEmail(input) {
    if (!input || !this.stage) return;
    this._targets.add(input);
    input.addEventListener('focus', () => {
      this.setState('email');
      this._lookAtTextProgress(input);
    });
    input.addEventListener('input', () => {
      if (this.state !== 'email') this.setState('email');
      this._lookAtTextProgress(input);
    });
    input.addEventListener('blur', () => this._idleIfFocusLeft(60));
  }

  /** Kolom password (+ tombol Lihat/Sembunyikan bila ada): tutup mata / mengintip. */
  bindPassword(input, toggleBtn = null, { toggleSelf = true } = {}) {
    if (!input || !this.stage) return;
    this._targets.add(input);
    if (toggleBtn) this._targets.add(toggleBtn);

    const updatePose = () => {
      this.isPasswordVisible = input.type === 'text';
      this.setState(this.isPasswordVisible ? 'peek' : 'password');
      if (this.isPasswordVisible) this.lookAt(0.35, 0.45);
    };

    input.addEventListener('focus', updatePose);
    input.addEventListener('input', updatePose);
    input.addEventListener('blur', () => this._idleIfFocusLeft(80));

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        if (toggleSelf) {
          input.type = input.type === 'password' ? 'text' : 'password';
          updatePose();
        } else {
          // Kode lain yang mengganti tipe kolom; baca hasilnya setelah semua handler klik selesai
          setTimeout(updatePose, 0);
        }
      });
    }
  }

  _bindEvents() {
    this.bindEmail(this.emailInput);
    this.bindPassword(this.passwordInput, this.togglePasswordBtn);

    // Subtle pointer tracking when idle on desktop
    window.addEventListener('pointermove', (e) => {
      if (this.state !== 'idle') return;
      const rect = this.stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = (e.clientX - cx) / (window.innerWidth * 0.45);
      const ny = (e.clientY - cy) / (window.innerHeight * 0.45);
      this.lookAt(nx * 0.65, ny * 0.65);
    });
  }
}

window.MascotLoginController = MascotLoginController;
