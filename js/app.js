const API_BASE_URL = (window.API_BASE_URL || 'https://your-app-production.up.railway.app')
  .replace(/\/+$/, '');
const TOKEN_KEY = 'northstarToken';
const USER_KEY = 'northstarUser';

const readStoredUser = () => {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || '{}');
  } catch {
    return {};
  }
};

const setMessage = (element, message, success = false) => {
  if (!element) return;
  element.textContent = message;
  element.classList.toggle('success', success);
};

const formatAmount = (amount) =>
  Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

const formatDate = (date) => {
  if (!date) return '—';
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? '—'
    : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

const verificationStatusLabels = {
  not_submitted: 'Not submitted',
  pending_review: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected'
};

const request = async (url, options = {}) => {
  const headers = { ...(options.headers || {}) };
  const token = sessionStorage.getItem(TOKEN_KEY);

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE_URL}${url}`, {
    credentials: 'include',
    ...options,
    headers
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
};

const redirectIfSignedOut = () => {
  if (!sessionStorage.getItem(TOKEN_KEY)) {
    window.location.replace('../html/login.html');
    return false;
  }
  return true;
};

const redirectIfSignedIn = () => {
  if (sessionStorage.getItem(TOKEN_KEY)) {
    window.location.replace('../html/dashboard.html');
    return true;
  }
  return false;
};

const handleProtectedError = (error, messageElement) => {
  if (error.status === 401) {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    window.location.replace('/html/login.html');
    return;
  }
  setMessage(messageElement, error.message || 'Something went wrong. Please try again.');
};

const renderTransaction = (transaction, fullList = false) => {
  const type = transaction.type || 'transaction';
  const status = transaction.status || 'completed';
  const amountClass = type === 'deposit' ? 'deposit' : type === 'withdrawal' ? 'withdrawal' : '';
  const sign = type === 'deposit' ? '+' : type === 'withdrawal' ? '−' : '';
  const description = transaction.description || `${type[0].toUpperCase()}${type.slice(1)}`;

  return `<div class="transaction-row">
    <div class="transaction-info">
      <span class="transaction-icon" aria-hidden="true">${type === 'deposit' ? '↙' : '↗'}</span>
      <span><strong>${escapeHtml(description)}</strong><span>${escapeHtml(transaction.reference || 'Account activity')}</span></span>
    </div>
    ${fullList ? '' : `<span class="transaction-type">${escapeHtml(type)}</span>`}
    <span class="transaction-date">${formatDate(transaction.createdAt)}</span>
    ${fullList ? `<span class="status-pill ${escapeHtml(status)}">${escapeHtml(status)}</span>` : ''}
    <span class="transaction-amount ${amountClass}">${sign}${formatAmount(transaction.amount)}</span>
  </div>`;
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

const updateIdentity = () => {
  const user = readStoredUser();
  const name = user.username || user.email || 'Account';
  document.querySelectorAll('[data-user-name]').forEach((element) => {
    element.textContent = name;
  });
  document.querySelectorAll('[data-user-initial]').forEach((element) => {
    element.textContent = name.trim().charAt(0).toUpperCase() || 'A';
  });
  const date = document.querySelector('[data-current-date]');
  if (date) {
    date.textContent = new Date().toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric'
    });
  }
};

const updateProfileImage = (imageUrl) => {
  const avatar = document.querySelector('[data-user-avatar]');
  const initial = document.querySelector('[data-user-initial]');
  if (!avatar || !initial) return;

  if (imageUrl) {
    avatar.src = imageUrl;
    avatar.hidden = false;
    initial.hidden = true;
    return;
  }

  avatar.removeAttribute('src');
  avatar.hidden = true;
  initial.hidden = false;
};

const setupNavigation = () => {
  const toggle = document.querySelector('[data-menu-toggle]');
  const sidebar = document.querySelector('[data-sidebar]');
  toggle?.addEventListener('click', () => sidebar?.classList.toggle('open'));
  document.querySelectorAll('[data-logout]').forEach((button) => {
    button.addEventListener('click', () => {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
      window.location.replace('../html/login.html');
    });
  });
  updateIdentity();
};

const completeAuthentication = (data) => {
  if (!data.token || !data.user) {
    throw new Error('The server returned an invalid authentication response.');
  }
  sessionStorage.setItem(TOKEN_KEY, data.token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
  window.location.assign('../html/dashboard.html');
};

const loginUser = async (fields) => {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(fields)
  });
  completeAuthentication(data);
};

const setupAuthForm = (form) => {
  if (redirectIfSignedIn()) return;

  const message = form.querySelector('[data-form-message]');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Please wait...';
    setMessage(message, '');

    const fields = Object.fromEntries(new FormData(form).entries());
    const isSignup = form.dataset.form === 'signup';
    try {
      if (isSignup) {
        const data = await request('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(fields)
        });
        completeAuthentication(data);
      } else {
        await loginUser(fields);
      }
    } catch (error) {
      setMessage(message, error.message || 'Could not complete your request.');
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
};

const loadDashboard = async () => {
  if (!redirectIfSignedOut()) return;
  const message = document.querySelector('[data-page-message]');
  try {
    const data = await request('/api/dashboard');
    const summary = data.summary || {};
    updateProfileImage(data.profileImage);
    const verificationStatus = document.querySelector('[data-verification-status]');
    if (verificationStatus) {
      const status = data.verificationStatus || 'not_submitted';
      verificationStatus.textContent = verificationStatusLabels[status] || verificationStatusLabels.not_submitted;
    }
    document.querySelector('[data-balance]').textContent = formatAmount(data.balance);
    document.querySelector('[data-deposits]').textContent = formatAmount(summary.totalDeposits);
    document.querySelector('[data-withdrawals]').textContent = formatAmount(summary.totalWithdrawals);
    document.querySelector('[data-count]').textContent = Number(summary.transactionCount || 0).toLocaleString();
    const list = document.querySelector('[data-recent-transactions]');
    list.innerHTML = data.recentTransactions?.length
      ? data.recentTransactions.map((transaction) => renderTransaction(transaction)).join('')
      : '<p class="empty-state">Your recent activity will appear here.</p>';
  } catch (error) {
    handleProtectedError(error, message);
    if (error.status !== 401) {
      document.querySelector('[data-recent-transactions]').innerHTML =
        '<p class="empty-state">Transactions could not be loaded. Please refresh to try again.</p>';
    }
  }
};

const setupDepositForm = (form) => {
  if (!form || !redirectIfSignedOut()) return;
  const message = form.querySelector('[data-deposit-message]');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = 'Starting payment...';
    setMessage(message, '');

    try {
      const amount = Number(new FormData(form).get('amount'));
      const result = await request('/api/payments/initialize', {
        method: 'POST',
        body: JSON.stringify({ amount })
      });
      const checkoutUrl = new URL(result.authorizationUrl);
      if (checkoutUrl.protocol !== 'https:' || !result.reference) {
        throw new Error('The server returned an invalid checkout session.');
      }
      window.location.assign(checkoutUrl.toString());
    } catch (error) {
      handleProtectedError(error, message);
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
};

const loadTransactions = async () => {
  if (!redirectIfSignedOut()) return;
  const message = document.querySelector('[data-page-message]');
  const list = document.querySelector('[data-transactions]');
  try {
    const data = await request('/api/transactions');
    const transactions = data.transactions || [];
    list.innerHTML = transactions.length
      ? transactions.map((transaction) => renderTransaction(transaction, true)).join('')
      : '<p class="empty-state">No transactions yet. Make a deposit to get started.</p>';
    document.querySelector('[data-transaction-count]').textContent =
      `${Number(data.count || 0).toLocaleString()} transaction${data.count === 1 ? '' : 's'}`;
  } catch (error) {
    handleProtectedError(error, message);
    if (error.status !== 401) {
      list.innerHTML = '<p class="empty-state">Transactions could not be loaded. Please refresh to try again.</p>';
    }
  }
};

const setupTransactionForm = (form) => {
  if (!redirectIfSignedOut()) return;
  const message = form.querySelector('[data-form-message]');
  const type = form.querySelector('[name="type"]');
  const notice = form.querySelector('[data-transaction-notice]');
  const descriptionField = form.querySelector('[data-description-field]');
  const submit = form.querySelector('[data-transaction-submit]');
  const help = form.querySelector('[data-transaction-help]');

  const updateTransactionType = () => {
    const isDeposit = type.value === 'deposit';
    notice.textContent = isDeposit
      ? 'Deposits are completed securely through Paystack. Your balance updates after payment verification.'
      : 'Withdrawals are deducted from your available balance immediately.';
    descriptionField.hidden = isDeposit;
    submit.textContent = isDeposit ? 'Continue to Paystack' : 'Withdraw funds';
    help.textContent = isDeposit
      ? 'You will be redirected to Paystack checkout to complete your deposit.'
      : 'Withdrawals require sufficient available balance.';
  };

  type.addEventListener('change', updateTransactionType);
  updateTransactionType();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = type.value === 'deposit' ? 'Starting Paystack checkout...' : 'Processing withdrawal...';
    setMessage(message, '');

    const fields = Object.fromEntries(new FormData(form).entries());
    try {
      if (fields.type === 'deposit') {
        const result = await request('/api/payments/initialize', {
          method: 'POST',
          body: JSON.stringify({ amount: Number(fields.amount) })
        });
        const checkoutUrl = new URL(result.authorizationUrl);
        if (checkoutUrl.protocol !== 'https:' || !result.reference) {
          throw new Error('The server returned an invalid checkout session.');
        }
        window.location.assign(checkoutUrl.toString());
        return;
      }

      const result = await request('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          type: fields.type,
          amount: Number(fields.amount),
          description: fields.description.trim()
        })
      });
      form.reset();
      setMessage(message, result.message || 'Transaction completed.', true);
      await loadTransactions();
    } catch (error) {
      handleProtectedError(error, message);
    } finally {
      submit.disabled = false;
      submit.textContent = originalText;
    }
  });
};

const statusMessage = document.querySelector('#api-status');
if (statusMessage) {
  request('/health')
    .then((health) => { statusMessage.textContent = health.message; })
    .catch(() => { statusMessage.textContent = 'The API status could not be reached.'; });
}

document.querySelectorAll('[data-form="login"], [data-form="signup"]').forEach(setupAuthForm);
if (document.querySelector('[data-page="dashboard"]')) {
  setupNavigation();
  loadDashboard();
  setupDepositForm(document.querySelector('[data-deposit-form]'));
}
if (document.querySelector('[data-page="transactions"]')) {
  setupNavigation();
  loadTransactions();
  setupTransactionForm(document.querySelector('[data-transaction-form]'));
}
