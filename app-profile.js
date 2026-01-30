const firebaseConfig = {
  apiKey: "AIzaSyBdcqSSWmjGnn3fsi8eDQTXtFDFUiYbtfU",
  authDomain: "devtrackr-149be.firebaseapp.com",
  projectId: "devtrackr-149be",
  storageBucket: "devtrackr-149be.firebasestorage.app",
  messagingSenderId: "936962359530",
  appId: "1:936962359530:web:0a27728821a2a02ea91793",
  measurementId: "G-VX3H0BDW39",
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

const btnLogout = document.getElementById("btn-logout");
const btnSave = document.getElementById("btn-save-profile");
const nameInput = document.getElementById("profile-name");
const bioInput = document.getElementById("profile-bio");
const totalLogsEl = document.getElementById("total-logs");
const streakEl = document.getElementById("streak-text-profile");
const lastLogEl = document.getElementById("last-log");
const ghCommitsEl = document.getElementById('gh-commits');
const ghPrsEl = document.getElementById('gh-prs');
const ghIssuesEl = document.getElementById('gh-issues');
const btnRefreshGh = document.getElementById('btn-refresh-gh');
const ghStatus = document.getElementById('gh-status');

btnLogout.onclick = () => {
  auth.signOut().then(() => {
    window.location.href = "index.html";
  });
};

function getLocalLogs() {
  try {
    const raw = localStorage.getItem('devtrackr_logs');
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function computeStatsForUser(uid) {
  const all = getLocalLogs();
  const logs = all.filter(l => l.userId === uid).sort((a,b) => new Date(b.date) - new Date(a.date));
  const total = logs.length;

  // last log date
  const last = logs.length ? logs[0].date : null;

  // streak computation (consecutive days ending today)
  const datesSet = new Set(logs.map(l => l.date));
  let streak = 0;
  let current = new Date();
  while (true) {
    const dStr = current.toISOString().slice(0,10);
    if (datesSet.has(dStr)) {
      streak++;
      current.setDate(current.getDate() - 1);
    } else {
      break;
    }
  }

  return { total, last, streak };
}

async function loadProfile() {
  const user = auth.currentUser;
  if (!user) return window.location.href = 'index.html';

  const doc = await db.collection('users').doc(user.uid).get();
  const data = doc.exists ? doc.data() : {};
  const profile = data.profile || {};

  nameInput.value = profile.name || data.displayName || user.displayName || '';
  bioInput.value = profile.bio || '';

  const stats = computeStatsForUser(user.uid);
  totalLogsEl.textContent = `Total logs: ${stats.total}`;
  streakEl.textContent = `Current streak: ${stats.streak} day(s)`;
  lastLogEl.textContent = `Last log: ${stats.last || 'No logs yet'}`;

  // fetch GitHub summary if username present
  if (data.githubUsername) {
    fetchGithubSummary(data.githubUsername);
  } else {
    ghCommitsEl.textContent = '—';
    ghPrsEl.textContent = '—';
    ghIssuesEl.textContent = '—';
    ghStatus.textContent = 'No GitHub username saved';
  }
}

btnSave.onclick = async () => {
  const user = auth.currentUser;
  if (!user) return alert('Please login');

  const profile = {
    name: nameInput.value.trim(),
    bio: bioInput.value.trim(),
  };

  await db.collection('users').doc(user.uid).set({ profile }, { merge: true });
  alert('Profile saved');
  loadProfile();
};

async function fetchGithubSummary(username) {
  ghStatus.textContent = 'Fetching...';
  ghCommitsEl.textContent = '—'; ghPrsEl.textContent = '—'; ghIssuesEl.textContent = '—';
  try {
    const since = new Date();
    since.setDate(since.getDate() - 7);
    const sinceTime = since.getTime();

    const res = await fetch(`https://api.github.com/users/${username}/events/public`);
    if (!res.ok) {
      ghStatus.textContent = `GitHub API error: ${res.status}`;
      return;
    }
    const events = await res.json();

    let commits = 0, prs = 0, issues = 0;
    (events || []).forEach(ev => {
      const evTime = new Date(ev.created_at).getTime();
      if (evTime < sinceTime) return;
      if (ev.type === 'PushEvent') {
        commits += (ev.payload && ev.payload.commits) ? ev.payload.commits.length : 0;
      } else if (ev.type === 'PullRequestEvent') {
        prs += 1;
      } else if (ev.type === 'IssuesEvent') {
        issues += 1;
      }
    });

    ghCommitsEl.textContent = String(commits);
    ghPrsEl.textContent = String(prs);
    ghIssuesEl.textContent = String(issues);
    ghStatus.textContent = `Updated: last 7 days`;
  } catch (e) {
    ghStatus.textContent = 'Failed to fetch GitHub data';
    console.error(e);
  }
}

btnRefreshGh?.addEventListener('click', async () => {
  const user = auth.currentUser;
  if (!user) return;
  const doc = await db.collection('users').doc(user.uid).get();
  const data = doc.exists ? doc.data() : {};
  if (!data.githubUsername) {
    ghStatus.textContent = 'No GitHub username saved';
    return;
  }
  fetchGithubSummary(data.githubUsername);
});

auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = 'index.html';
  } else {
    loadProfile();
  }
});
