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

const btnLogout = document.getElementById("btn-logout");
btnLogout.onclick = () => {
  auth.signOut().then(() => {
    window.location.href = "index.html";
  });
};

auth.onAuthStateChanged((user) => {
  if (!user) {
    window.location.href = "index.html";
  }
});

const codeInput = document.getElementById("code-input");
const codeStdin = document.getElementById("code-stdin");
const codeLang = document.getElementById("code-lang");
const btnRunCode = document.getElementById("btn-run-code");
const codeOutput = document.getElementById("code-output");

let pyodideReady = false;
let pyodide = null;

// Show loading status for Python
const langStatus = document.createElement('div');
langStatus.id = 'lang-status';
langStatus.style.cssText = 'font-size: 11px; color: #9aa9bd; margin-top: 4px; display: none;';
codeLang.parentElement.appendChild(langStatus);

// Initialize Pyodide for Python support
async function initPyodide() {
  try {
    if (!window.loadPyodide) {
      throw new Error('Pyodide script not loaded');
    }

    langStatus.textContent = 'Loading Python...';
    langStatus.style.display = 'block';
    btnRunCode.disabled = true;
    btnRunCode.style.opacity = '0.5';
    btnRunCode.style.cursor = 'not-allowed';

    const py = await window.loadPyodide();
    pyodide = py;
    pyodideReady = true;

    langStatus.textContent = 'Python ready';
    langStatus.style.color = '#86efac';
    langStatus.style.display = 'none';
    btnRunCode.disabled = false;
    btnRunCode.style.opacity = '1';
    btnRunCode.style.cursor = 'pointer';
  } catch (e) {
    console.error("Pyodide init failed:", e);
    langStatus.textContent = 'Python unavailable (try JavaScript)';
    langStatus.style.display = 'block';
    langStatus.style.color = '#f87171';
  }
}

// Start initialization immediately
initPyodide();

function runJavaScript(userCode, inputText) {
  const inputLines = inputText.split(/\r?\n/);
  let inputIdx = 0;
  let output = "";

  function print(...args) {
    output += args.map(a => (a === undefined ? 'undefined' : String(a))).join(' ') + '\n';
  }

  function input(prompt) {
    const v = inputLines[inputIdx++];
    return v === undefined ? '' : v;
  }

  try {
    const runner = new Function('print', 'input', "const console = { log: print };\n" + userCode);
    const result = runner(print, input);
    if (result !== undefined) print(result);
    return output || 'Code executed (no output).';
  } catch (e) {
    return 'Error: ' + (e && e.message ? e.message : String(e));
  }
}

async function runPython(userCode, inputText) {
  if (!pyodideReady || !pyodide) {
    return 'Python runtime initializing... please wait and try again.';
  }

  const inputLines = inputText.split(/\r?\n/);

  try {
    // Set up globals in Pyodide namespace
    pyodide.globals.set('input_lines', inputLines);
    pyodide.globals.set('input_idx', [0]);
    pyodide.globals.set('output_buffer', []);

    // Define print and input in Python
    await pyodide.runPythonAsync(`
input_count = [0]

def print(*args, sep=' ', end='\\n', **kwargs):
    output_buffer.append(sep.join(str(a) for a in args) + end)

def input(prompt=''):
    idx = input_idx[0]
    input_idx[0] += 1
    if idx >= len(input_lines):
        raise EOFError(f'input() called but only {idx} line(s) provided in Input box')
    return input_lines[idx] if input_lines[idx] is not None else ''
    `);

    // Normalize user code: remove common leading whitespace
    const lines = userCode.split('\n');
    const minIndent = lines
      .filter(line => line.trim().length > 0)
      .reduce((min, line) => {
        const indent = line.match(/^ */)[0].length;
        return Math.min(min, indent);
      }, Infinity);

    const normalized = lines
      .map(line => line.slice(minIndent > 0 ? minIndent : 0))
      .join('\n')
      .trim();

    // Execute user code
    await pyodide.runPythonAsync(normalized);

    // Get result
    const output = pyodide.globals.get('output_buffer');
    const result = output.length > 0 ? output.join('').trim() : 'Code executed (no output).';
    return result;
  } catch (e) {
    return 'Error: ' + (e && e.message ? e.message : String(e));
  }
}

btnRunCode.onclick = async () => {
  const lang = codeLang.value || 'javascript';
  const inputText = codeStdin.value || "";
  const userCode = codeInput.value || "";
  codeOutput.textContent = "Running...";

  let result;
  if (lang === 'python') {
    result = await runPython(userCode, inputText);
  } else {
    result = runJavaScript(userCode, inputText);
  }

  codeOutput.textContent = result;
  codeOutput.textContent = result;
};

// Default Snippets
const defaults = {
  javascript: `// JavaScript Demo
const name = input("Enter your name:");
print("Hello, " + name + "! Welcome to DevTrackr.");
print("Count to 3:");
for (let i = 1; i <= 3; i++) {
  print(i);
}`,
  python: `# Python Demo
name = input("Enter your name: ")
print(f"Hello, {name}! Welcome to DevTrackr.")
print("Count to 3:")
for i in range(1, 4):
    print(i)
`
};

// Set initial default
if (codeInput && !codeInput.value) {
  codeInput.value = defaults.javascript;
  if (codeStdin) codeStdin.value = "Judge";
}

// Switch code when language changes
if (codeLang) {
  codeLang.onchange = () => {
    const lang = codeLang.value;
    if (defaults[lang]) {
      codeInput.value = defaults[lang];
      codeOutput.textContent = "Language switched to " + lang + ". Click Run.";
    }
  };
}
