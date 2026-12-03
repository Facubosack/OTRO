// OTRO - Authentication & User Profile Management (Firebase Auth + Firestore)
const Auth = {
  currentUser: null,
  isAuthReady: false,
  _draftPortfolioPhotos: [],
  _draftCompletedWorks: [],
  _pendingNewWorkPhoto: '',

  init() {
    this.bindEvents();

    if (typeof auth !== 'undefined' && auth) {
      auth.onAuthStateChanged(async (firebaseUser) => {
        this.isAuthReady = true;
        if (firebaseUser) {
          console.log("👤 Usuario autenticado con Firebase:", firebaseUser.displayName, firebaseUser.email);
          await this.syncUserProfile(firebaseUser);
        } else {
          console.log("👤 No hay sesión activa en Firebase.");
          this.currentUser = null;
          // Clear any stale cached user from a previous session
          localStorage.removeItem(STORAGE_KEYS.USER);
          localStorage.removeItem(STORAGE_KEYS.CHATS);
          this.updateUI();
          window.dispatchEvent(new CustomEvent('userAuthChanged', { detail: { user: null } }));
        }
      });
    } else {
      console.warn("Firebase Auth no disponible.");
      this.isAuthReady = true;
      this.currentUser = null;
      this.updateUI();
    }
  },

  bindEvents() {
    // Google Sign-In button in Auth Modal
    const googleBtn = document.getElementById('google-signin-btn');
    if (googleBtn) {
      googleBtn.addEventListener('click', () => this.signInWithGoogle());
    }

    // Avatar button in header (desktop & mobile)
    const avatarBtn = document.getElementById('user-avatar-btn');
    if (avatarBtn) {
      avatarBtn.addEventListener('click', () => {
        if (this.currentUser) {
          this.openProfileModal();
        } else {
          this.openAuthModal('Iniciá sesión para gestionar tus pedidos y perfil');
        }
      });
    }

    // Header Login button (when logged out)
    const headerLoginBtn = document.getElementById('header-login-btn');
    if (headerLoginBtn) {
      headerLoginBtn.addEventListener('click', () => {
        this.openAuthModal('Ingresá a OTRO con tu cuenta de Google');
      });
    }

    // Bottom Navigation Perfil button
    const navBottomProfileBtn = document.getElementById('nav-bottom-profile-btn');
    if (navBottomProfileBtn) {
      navBottomProfileBtn.addEventListener('click', () => {
        if (this.currentUser) {
          this.openProfileModal();
        } else {
          this.openAuthModal('Iniciá sesión para ver tu perfil y pedidos');
        }
      });
    }

    // Profile Modal: Form Submit
    const profileForm = document.getElementById('profile-edit-form');
    if (profileForm) {
      profileForm.addEventListener('submit', (e) => this.handleProfileSubmit(e));
    }

    // Profile Modal: Sign Out button
    const signOutBtn = document.getElementById('profile-signout-btn');
    if (signOutBtn) {
      signOutBtn.addEventListener('click', () => this.signOut());
    }

    // Profile Modal: Role toggle inside profile (Client vs Provider)
    const profileRoleRadios = document.querySelectorAll('input[name="profile-role"]');
    profileRoleRadios.forEach(radio => {
      radio.addEventListener('change', (e) => {
        const providerFields = document.getElementById('provider-extra-fields');
        if (providerFields) {
          providerFields.style.display = e.target.value === 'provider' ? 'block' : 'none';
        }
      });
    });

    // Portfolio multiple photos upload
    const photosInput = document.getElementById('profile-photos-input');
    if (photosInput) {
      photosInput.addEventListener('change', (e) => this.handlePortfolioPhotosSelect(e));
    }

    // Single photo attachment for a specific completed work
    const workPhotoInput = document.getElementById('new-work-photo-input');
    if (workPhotoInput) {
      workPhotoInput.addEventListener('change', (e) => this.handleNewWorkPhotoSelect(e));
    }

    // Add completed work button
    const addWorkBtn = document.getElementById('btn-add-completed-work');
    if (addWorkBtn) {
      addWorkBtn.addEventListener('click', () => this.handleAddDraftWork());
    }
  },

  async syncUserProfile(firebaseUser) {
    // If localStorage had a different account cached, wipe stale user data immediately
    try {
      const prevCached = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER) || 'null');
      if (prevCached && prevCached.uid && prevCached.uid !== firebaseUser.uid) {
        localStorage.removeItem(STORAGE_KEYS.USER);
        localStorage.removeItem(STORAGE_KEYS.CHATS);
        localStorage.removeItem('otro_user_location');
      }
    } catch (e) {}

    let profileData = {
      uid: firebaseUser.uid,
      name: firebaseUser.displayName || 'Vecino',
      email: firebaseUser.email || '',
      photoURL: firebaseUser.photoURL || '',
      phone: '',
      zone: 'CABA',
      role: Storage.getRole() || 'client',
      trades: [],
      bio: '',
      hourlyRate: ''
    };

    // Immediately show THIS user's real identity in header while Firestore loads
    this.currentUser = profileData;
    this.updateUI();

    if (typeof db !== 'undefined' && db) {
      try {
        const userDocRef = db.collection('users').doc(firebaseUser.uid);
        const docSnap = await userDocRef.get();

        if (docSnap.exists) {
          // Merge remote data
          profileData = { ...profileData, ...docSnap.data() };
        } else {
          // Create initial user doc in Firestore
          await userDocRef.set(profileData);
          console.log("🌱 Perfil de usuario creado en Firestore:", firebaseUser.uid);
        }
      } catch (err) {
        console.warn("No se pudo sincronizar perfil con Firestore (usando datos locales):", err);
      }
    }

    this.currentUser = profileData;
    // Save to local storage for offline use
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(profileData));
    if (profileData.role) {
      Storage.setRole(profileData.role);
    }

    this.updateUI();
    window.dispatchEvent(new CustomEvent('userAuthChanged', { detail: { user: profileData } }));
  },

  updateUI() {
    const headerLoginBtn = document.getElementById('header-login-btn');
    const userAvatarBtn = document.getElementById('user-avatar-btn');
    const avatarText = document.getElementById('user-avatar-text');
    const avatarImg = document.getElementById('user-avatar-img');

    if (this.currentUser && this.currentUser.uid) {
      // User is logged in
      if (headerLoginBtn) headerLoginBtn.style.display = 'none';
      if (userAvatarBtn) {
        userAvatarBtn.style.display = 'flex';
        userAvatarBtn.title = `Perfil: ${this.currentUser.name}`;
      }

      // Check if user has a Google photo
      if (this.currentUser.photoURL && avatarImg) {
        avatarImg.src = this.currentUser.photoURL;
        avatarImg.style.display = 'block';
        if (avatarText) avatarText.style.display = 'none';
      } else if (avatarText) {
        // Initials fallback
        const initials = (this.currentUser.name || 'U')
          .split(' ')
          .map(w => w[0])
          .slice(0, 2)
          .join('')
          .toUpperCase();
        avatarText.textContent = initials;
        avatarText.style.display = 'block';
        if (avatarImg) {
          avatarImg.src = '';
          avatarImg.style.display = 'none';
        }
      }
    } else {
      // User is logged out
      if (headerLoginBtn) headerLoginBtn.style.display = 'inline-flex';
      if (userAvatarBtn) userAvatarBtn.style.display = 'none';
      if (avatarImg) {
        avatarImg.src = '';
        avatarImg.style.display = 'none';
      }
      if (avatarText) avatarText.textContent = '';
    }
  },

  async signInWithGoogle() {
    if (typeof auth === 'undefined' || !auth || !googleProvider) {
      App.showToast('El servicio de autenticación no está listo.', '⚠️');
      return;
    }

    const googleBtn = document.getElementById('google-signin-btn');
    if (googleBtn) {
      googleBtn.disabled = true;
      googleBtn.innerHTML = `<span>⏳</span> Conectando con Google...`;
    }

    try {
      const result = await auth.signInWithPopup(googleProvider);
      const user = result.user;
      console.log("✅ Inicio de sesión exitoso con Google:", user.displayName);
      
      this.closeAuthModal();
      App.showToast(`¡Hola, ${user.displayName.split(' ')[0]}! Bienvenido a OTRO.`, '👋');
    } catch (error) {
      console.error("Error al iniciar sesión con Google:", error);
      if (error.code === 'auth/popup-closed-by-user') {
        App.showToast('Inicio de sesión cancelado.', 'ℹ️');
      } else if (error.code === 'auth/configuration-not-found' || error.code === 'auth/operation-not-allowed') {
        App.showToast('Falta habilitar el proveedor de Google en la consola de Firebase.', '⚠️');
      } else {
        App.showToast(`Error de autenticación: ${error.message}`, '⚠️');
      }
    } finally {
      if (googleBtn) {
        googleBtn.disabled = false;
        googleBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/></svg>
          <span>Continuar con Google</span>
        `;
      }
    }
  },

  async signOut() {
    if (confirm("¿Estás seguro de que querés cerrar sesión?")) {
      if (typeof auth !== 'undefined' && auth) {
        await auth.signOut();
      }
      this.currentUser = null;
      localStorage.removeItem(STORAGE_KEYS.USER);
      localStorage.removeItem(STORAGE_KEYS.ROLE);
      localStorage.removeItem(STORAGE_KEYS.CHATS);
      localStorage.removeItem('otro_welcome_seen');
      localStorage.removeItem('otro_user_location');
      Storage.setRole('client');
      this.closeProfileModal();
      this.updateUI();
      App.showToast('Sesión cerrada correctamente.', '🔒');
      App.showWelcomeView();
    }
  },

  openAuthModal(reasonMessage = '') {
    const modal = document.getElementById('auth-modal');
    const reasonEl = document.getElementById('auth-modal-reason');
    if (!modal) return;

    if (reasonEl) {
      reasonEl.textContent = reasonMessage || 'Ingresá con tu cuenta para publicar tareas o postularte.';
    }

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  closeAuthModal() {
    const modal = document.getElementById('auth-modal');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  openProfileModal() {
    if (!this.currentUser) {
      this.openAuthModal('Iniciá sesión con Google para configurar tu perfil y subir tus trabajos.');
      return;
    }
    const modal = document.getElementById('profile-modal');
    if (!modal) return;

    // Populate profile fields
    const nameInput = document.getElementById('profile-name-input');
    const phoneInput = document.getElementById('profile-phone-input');
    const zoneInput = document.getElementById('profile-zone-input');
    const emailEl = document.getElementById('profile-user-email');
    const photoEl = document.getElementById('profile-preview-photo');
    const initialsEl = document.getElementById('profile-preview-initials');
    const rateInput = document.getElementById('profile-rate-input');
    const bioInput = document.getElementById('profile-bio-input');
    const whatIDoInput = document.getElementById('profile-what-i-do-input');
    const whatIDontDoInput = document.getElementById('profile-what-i-dont-do-input');

    if (nameInput) nameInput.value = this.currentUser.name || '';
    if (phoneInput) phoneInput.value = this.currentUser.phone || '';
    if (zoneInput) zoneInput.value = this.currentUser.zone || '';
    if (emailEl) emailEl.textContent = this.currentUser.email || 'Sin email';

    const latInput = document.getElementById('profile-lat-input');
    const lngInput = document.getElementById('profile-lng-input');
    if (latInput) latInput.value = this.currentUser.lat || '';
    if (lngInput) lngInput.value = this.currentUser.lng || '';

    if (this.currentUser.photoURL && photoEl) {
      photoEl.src = this.currentUser.photoURL;
      photoEl.style.display = 'block';
      if (initialsEl) initialsEl.style.display = 'none';
    } else if (initialsEl) {
      initialsEl.textContent = (this.currentUser.name || 'U').substring(0, 2).toUpperCase();
      initialsEl.style.display = 'flex';
      if (photoEl) photoEl.style.display = 'none';
    }

    // Role radio buttons
    const role = this.currentUser.role || Storage.getRole() || 'client';
    const roleRadio = document.querySelector(`input[name="profile-role"][value="${role}"]`);
    if (roleRadio) roleRadio.checked = true;

    // Show/hide provider fields
    const providerFields = document.getElementById('provider-extra-fields');
    if (providerFields) {
      providerFields.style.display = role === 'provider' ? 'block' : 'none';
    }

    if (rateInput) rateInput.value = this.currentUser.hourlyRate || '';
    if (bioInput) bioInput.value = this.currentUser.bio || '';
    if (whatIDoInput) whatIDoInput.value = this.currentUser.whatIDo || '';
    if (whatIDontDoInput) whatIDontDoInput.value = this.currentUser.whatIDontDo || '';

    // Checkboxes for trades
    const trades = this.currentUser.trades || [];
    document.querySelectorAll('input[name="profile-trade"]').forEach(checkbox => {
      checkbox.checked = trades.includes(checkbox.value);
    });

    // Draft copies of portfolio photos & completed works
    this._draftPortfolioPhotos = Array.isArray(this.currentUser.portfolioPhotos)
      ? [...this.currentUser.portfolioPhotos]
      : [];
    this._draftCompletedWorks = Array.isArray(this.currentUser.completedWorks)
      ? [...this.currentUser.completedWorks]
      : [];
    this._pendingNewWorkPhoto = '';
    const photoLabel = document.getElementById('new-work-photo-label');
    if (photoLabel) photoLabel.textContent = 'Adjuntar foto (opcional)';

    this.renderDraftPortfolioPhotos();
    this.renderDraftCompletedWorks();

    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  compressImageFile(file, maxWidth = 760, quality = 0.72) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = ev.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  async handlePortfolioPhotosSelect(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    if (this._draftPortfolioPhotos.length + files.length > 8) {
      App.showToast('Podés subir hasta 8 fotos destacadas en tu galería.', 'ℹ️');
    }

    const toProcess = files.slice(0, Math.max(0, 8 - this._draftPortfolioPhotos.length));
    for (const file of toProcess) {
      try {
        const dataUrl = await this.compressImageFile(file);
        this._draftPortfolioPhotos.push({
          url: dataUrl,
          caption: file.name.replace(/\.[^/.]+$/, '')
        });
      } catch (err) {
        console.warn("Error procesando imagen:", err);
      }
    }

    e.target.value = '';
    this.renderDraftPortfolioPhotos();
  },

  async handleNewWorkPhotoSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      this._pendingNewWorkPhoto = await this.compressImageFile(file);
      const label = document.getElementById('new-work-photo-label');
      if (label) label.textContent = '✅ Foto lista para adjuntar';
    } catch (err) {
      console.warn("Error al adjuntar foto de trabajo:", err);
    }
    e.target.value = '';
  },

  renderDraftPortfolioPhotos() {
    const container = document.getElementById('profile-photos-preview-grid');
    if (!container) return;

    if (this._draftPortfolioPhotos.length === 0) {
      container.innerHTML = `<div style="font-size: 0.78rem; color: var(--text-muted); padding: 8px 0;">Aún no subiste fotos a tu galería.</div>`;
      return;
    }

    container.innerHTML = this._draftPortfolioPhotos.map((p, idx) => {
      const src = typeof p === 'string' ? p : p.url;
      return `
        <div class="profile-photo-thumb">
          <img src="${src}" alt="Foto ${idx + 1}" onclick="App.openPhotoLightbox('${src}', 'Foto de mi galería')">
          <button type="button" class="photo-thumb-remove" onclick="Auth.removeDraftPortfolioPhoto(${idx})" title="Eliminar foto">✕</button>
        </div>
      `;
    }).join('');
  },

  removeDraftPortfolioPhoto(index) {
    this._draftPortfolioPhotos.splice(index, 1);
    this.renderDraftPortfolioPhotos();
  },

  handleAddDraftWork() {
    const titleInput = document.getElementById('new-work-title-input');
    const zoneInput = document.getElementById('new-work-zone-input');
    const detailInput = document.getElementById('new-work-detail-input');

    const title = titleInput ? titleInput.value.trim() : '';
    const zone = zoneInput ? zoneInput.value.trim() : (this.currentUser?.zone || 'CABA');
    const detail = detailInput ? detailInput.value.trim() : '';

    if (!title) {
      App.showToast('Escribí el título del trabajo que realizaste.', '⚠️');
      if (titleInput) titleInput.focus();
      return;
    }

    const workItem = {
      title,
      zone: zone || 'CABA',
      date: 'Finalizado',
      detail: detail || 'Trabajo realizado a domicilio.',
      photo: this._pendingNewWorkPhoto || ''
    };

    this._draftCompletedWorks.unshift(workItem);

    // If a photo was attached to this work, also add it to the gallery if space permits
    if (this._pendingNewWorkPhoto && this._draftPortfolioPhotos.length < 8) {
      this._draftPortfolioPhotos.unshift({
        url: this._pendingNewWorkPhoto,
        caption: `${title} (${zone || 'CABA'})`
      });
      this.renderDraftPortfolioPhotos();
    }

    // Clear inputs
    if (titleInput) titleInput.value = '';
    if (zoneInput) zoneInput.value = '';
    if (detailInput) detailInput.value = '';
    this._pendingNewWorkPhoto = '';
    const photoLabel = document.getElementById('new-work-photo-label');
    if (photoLabel) photoLabel.textContent = 'Adjuntar foto (opcional)';

    this.renderDraftCompletedWorks();
    App.showToast('Trabajo agregado a tu lista. Recordá tocar "Guardar Cambios".', '🛠️');
  },

  renderDraftCompletedWorks() {
    const container = document.getElementById('profile-completed-works-list');
    if (!container) return;

    if (this._draftCompletedWorks.length === 0) {
      container.innerHTML = `<div style="font-size: 0.78rem; color: var(--text-muted); padding: 6px 0;">Todavía no agregaste trabajos realizados a tu historial.</div>`;
      return;
    }

    container.innerHTML = this._draftCompletedWorks.map((w, idx) => `
      <div class="draft-work-row">
        ${w.photo ? `<img src="${w.photo}" alt="" class="draft-work-thumb">` : ''}
        <div class="draft-work-info">
          <strong>✅ ${App.escapeHTML(w.title)}</strong>
          <span>📍 ${App.escapeHTML(w.zone)} · ${App.escapeHTML(w.detail)}</span>
        </div>
        <button type="button" class="draft-work-remove-btn" onclick="Auth.removeDraftCompletedWork(${idx})" title="Quitar trabajo">🗑️</button>
      </div>
    `).join('');
  },

  removeDraftCompletedWork(index) {
    this._draftCompletedWorks.splice(index, 1);
    this.renderDraftCompletedWorks();
  },

  closeProfileModal() {
    const modal = document.getElementById('profile-modal');
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  async handleProfileSubmit(e) {
    e.preventDefault();
    if (!this.currentUser) return;

    const name = document.getElementById('profile-name-input').value.trim();
    const phone = document.getElementById('profile-phone-input').value.trim();
    const zone = document.getElementById('profile-zone-input').value.trim();
    const role = document.querySelector('input[name="profile-role"]:checked')?.value || 'client';

    const trades = [];
    document.querySelectorAll('input[name="profile-trade"]:checked').forEach(cb => {
      trades.push(cb.value);
    });

    const hourlyRate = document.getElementById('profile-rate-input')?.value.trim() || '';
    const bio = document.getElementById('profile-bio-input')?.value.trim() || '';
    const whatIDo = document.getElementById('profile-what-i-do-input')?.value.trim() || '';
    const whatIDontDo = document.getElementById('profile-what-i-dont-do-input')?.value.trim() || '';
    const lat = document.getElementById('profile-lat-input')?.value || this.currentUser.lat || null;
    const lng = document.getElementById('profile-lng-input')?.value || this.currentUser.lng || null;

    // If the user typed a work title in the mini-form and forgot to click "+ Agregar", include it automatically!
    const pendingWorkTitle = document.getElementById('new-work-title-input')?.value.trim();
    if (pendingWorkTitle) {
      this.handleAddDraftWork();
    }

    if (!name) {
      App.showToast('Por favor completá tu nombre.', '⚠️');
      return;
    }

    const updated = {
      ...this.currentUser,
      name,
      phone,
      zone: zone || 'CABA',
      lat: lat ? parseFloat(lat) : null,
      lng: lng ? parseFloat(lng) : null,
      role,
      trades,
      hourlyRate,
      bio,
      whatIDo,
      whatIDontDo,
      portfolioPhotos: this._draftPortfolioPhotos,
      completedWorks: this._draftCompletedWorks
    };

    this.currentUser = updated;
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
    Storage.setRole(role);

    // Sync to Firestore
    if (typeof db !== 'undefined' && db && updated.uid) {
      try {
        await db.collection('users').doc(updated.uid).set(updated, { merge: true });
        console.log("☁️ Perfil ampliado de prestador actualizado en Firestore.");
      } catch (err) {
        console.warn("No se pudo actualizar en Firestore:", err);
      }
    }

    this.updateUI();
    this.closeProfileModal();
    window.dispatchEvent(new CustomEvent('prosUpdated'));
    App.showToast('¡Tu perfil y trabajos fueron guardados con éxito!', '✅');
  }
};

// Auto-initialize when loaded
document.addEventListener('DOMContentLoaded', () => {
  Auth.init();
});
