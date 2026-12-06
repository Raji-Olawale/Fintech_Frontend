(() => {
  const form = document.querySelector('[data-video-form]');
  if (!form) return;

  const maxFileSize = 25 * 1024 * 1024;
  const allowedMimeTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
  const fileInput = form.querySelector('[name="video"]');
  const message = form.querySelector('[data-video-message]');
  const statusElement = document.querySelector('[data-verification-status]');
  const statusLabels = {
    not_submitted: 'Not submitted',
    pending_review: 'Pending review',
    approved: 'Approved',
    rejected: 'Rejected'
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = fileInput.files[0];
    if (!file) {
      setMessage(message, 'Choose a verification video to upload.');
      return;
    }
    if (!allowedMimeTypes.includes(file.type)) {
      setMessage(message, 'Choose an MP4, WebM or MOV video.');
      return;
    }
    if (file.size > maxFileSize) {
      setMessage(message, 'The video must be no larger than 25 MB.');
      return;
    }

    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Submitting...';
    setMessage(message, '');

    try {
      const formData = new FormData();
      formData.append('video', file);
      const result = await request('/api/videos/verification-video', {
        method: 'POST',
        body: formData
      });

      const status = result.verificationStatus || 'pending_review';
      if (statusElement) {
        statusElement.textContent = statusLabels[status] || statusLabels.not_submitted;
      }
      form.reset();
      setMessage(message, result.message || 'Verification video submitted successfully.', true);
    } catch (error) {
      if (error.status === 401) {
        handleProtectedError(error, message);
        return;
      }
      setMessage(message, error.message || 'Could not submit verification video.');
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
})();
