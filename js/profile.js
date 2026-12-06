(() => {
  const form = document.querySelector('[data-profile-form]');
  if (!form) return;

  const TOKEN_KEY = 'northstarToken';
  const USER_KEY = 'northstarUser';
  const message = form.querySelector('[data-avatar-message]');
  const fileInput = form.querySelector('[name="profile"]');
  const avatar = document.querySelector('[data-user-avatar]');
  const initial = document.querySelector('[data-user-initial]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = fileInput.files[0];
    if (!file) {
      message.textContent = 'Choose a profile picture to upload.';
      message.classList.remove('success');
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Uploading...';
    message.textContent = '';
    message.classList.remove('success');

    try {
      const headers = {};
      const token = sessionStorage.getItem(TOKEN_KEY);
      if (token) headers.Authorization = `Bearer ${token}`;

      const response = await fetch(`${API_BASE_URL}/api/profile/upload-profile`, {
        method: 'POST',
        headers,
        body: new FormData(form)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const error = new Error(result.message || `Upload failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      if (!result.profileImage) {
        throw new Error('The server did not return a profile image URL.');
      }

      avatar.src = result.profileImage;
      avatar.hidden = false;
      initial.hidden = true;
      const user = JSON.parse(sessionStorage.getItem(USER_KEY) || '{}');
      user.profileImage = result.profileImage;
      sessionStorage.setItem(USER_KEY, JSON.stringify(user));
      message.textContent = result.message || 'Profile picture uploaded successfully.';
      message.classList.add('success');
    } catch (error) {
      if (error.status === 401) {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(USER_KEY);
        window.location.replace('../html/login.html');
        return;
      }
      message.textContent = error.message || 'Could not upload profile picture.';
      message.classList.remove('success');
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
})();
