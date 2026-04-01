// app.js
// Tick Time Converter - Optimized Mobile Version
// Features: Dynamic acceleration, debounced requests, full-screen mobile support

const i18n = {
  en: {
    title: "RBAS TICK TIME CONVERTER",
    subtitle: "Hold buttons to repeat",
    tickValue: "Tick Value (10 digits)",
    digits: "digits",
    convert: "Convert to DateTime",
    converting: "Converting...",
    year: "Year",
    month: "Month",
    day: "Day",
    hour: "Hour",
    minute: "Minute",
    second: "Second",
    invalidInput: "Enter exactly 10 digits",
    serverError: "Server error",
    range: "Range",
    epoch: "Epoch",
    to: "to",
    index: "Index",
    dayOfYear: "Day",
    outOfRange: "Out of range"
  },
  zh: {
    title: "RBAS滴答时间转换器",
    subtitle: "按住按钮可连续调整",
    tickValue: "滴答值 (10位数字)",
    digits: "位数字",
    convert: "转换为日期时间",
    converting: "转换中...",
    year: "年",
    month: "月",
    day: "日",
    hour: "时",
    minute: "分",
    second: "秒",
    invalidInput: "请输入10位数字",
    serverError: "服务器错误",
    range: "范围",
    epoch: "纪元",
    to: "至",
    index: "索引",
    dayOfYear: "年内第几天",
    outOfRange: "超出范围"
  }
};

// Configuration
const CONFIG = {
  MIN_TICK: 1000000000,
  MAX_TICK: 1379600000,
  BASE_TICK: 1000000000,
  TICK_STEP: 10000,
  REPEAT_START_DELAY: 400,
  REPEAT_MIN_SPEED: 50,
  REPEAT_ACCELERATION: 15,
  DEBOUNCE_DELAY: 250,
  // API endpoint - uses relative path for flexibility
  API_ENDPOINT: './api/tick'
};

// State
let currentLang = 'en';
let isConverting = false;
let adjustTimeout = null;
let debounceTimer = null;
let currentAdjustAmount = 0;
let repeatSpeed = 200;

// DOM Elements
const elements = {
  tickInput: document.getElementById('tickInput'),
  digitCounter: document.getElementById('digitCounter'),
  convertBtn: document.getElementById('convertBtn'),
  convertText: document.getElementById('convertText'),
  resultPanel: document.getElementById('resultPanel'),
  resultGrid: document.getElementById('resultGrid'),
  fullDate: document.getElementById('fullDate'),
  repeatIndicator: document.getElementById('repeatIndicator'),
  title: document.getElementById('title'),
  subtitle: document.getElementById('subtitle'),
  tickValue: document.getElementById('tickValue'),
  info: document.getElementById('info'),
  btnEn: document.getElementById('btn-en'),
  btnZh: document.getElementById('btn-zh')
};

// ==================== Initialization ====================

document.addEventListener('DOMContentLoaded', () => {
  initLanguage();
  initInput();
  initAdjustButtons();
  initDefaults();
});

function initLanguage() {
  const savedLang = localStorage.getItem('lang') || 'en';
  setLang(savedLang);
}

function initDefaults() {
  elements.tickInput.value = CONFIG.MIN_TICK.toString();
  updateDigitCounter();
  // Delayed initial conversion
  setTimeout(doConvert, 100);
}

// ==================== Language Functions ====================

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('lang', lang);

  // Update buttons
  elements.btnEn.classList.toggle('active', lang === 'en');
  elements.btnZh.classList.toggle('active', lang === 'zh');

  // Update text
  const t = i18n[lang];
  elements.title.textContent = t.title;
  elements.subtitle.textContent = t.subtitle;
  elements.tickValue.textContent = t.tickValue;

  if (!isConverting) {
    elements.convertText.textContent = t.convert;
  }

  elements.info.textContent =
    `${t.range}: ${CONFIG.MIN_TICK} - ${CONFIG.MAX_TICK} | ${t.epoch}: 2022-01-01 ${t.to} 2125-12-31`;

  updateDigitCounter();
}

// ==================== Input Handling ====================

function initInput() {
  const input = elements.tickInput;

  // Input validation - only numbers
  input.addEventListener('input', function (e) {
    let val = this.value.replace(/[^0-9]/g, '');
    if (val.length > 10) val = val.slice(0, 10);
    this.value = val;
    updateDigitCounter();
  });

  // Prevent non-numeric keys
  input.addEventListener('keypress', function (e) {
    if (!/[0-9]/.test(e.key)) {
      e.preventDefault();
      return false;
    }
  });

  // Handle paste
  input.addEventListener('paste', function (e) {
    e.preventDefault();
    const pasted = (e.clipboardData || window.clipboardData).getData('text');
    const numbers = pasted.replace(/[^0-9]/g, '').slice(0, 10);
    this.value = numbers;
    updateDigitCounter();
  });

  // Enter key to convert
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      doConvert();
    }
  });
}

function updateDigitCounter() {
  const len = elements.tickInput.value.length;
  const t = i18n[currentLang];
  elements.digitCounter.textContent = `${len} / 10 ${t.digits}`;

  if (len === 10) {
    elements.tickInput.classList.add('valid');
    elements.tickInput.classList.remove('error');
    elements.digitCounter.classList.add('valid');
    elements.digitCounter.classList.remove('error');
  } else {
    elements.tickInput.classList.remove('valid');
    elements.digitCounter.classList.remove('valid');
    elements.digitCounter.classList.add('error');
  }
}

// ==================== Adjust Button Logic (Fixed) ====================

function initAdjustButtons() {
  const buttons = document.querySelectorAll('.adjust-btn[data-amount]');

  buttons.forEach(btn => {
    const amount = parseInt(btn.dataset.amount);

    // Mouse events
    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      startAdjust(amount);
    });

    btn.addEventListener('mouseup', stopAdjust);
    btn.addEventListener('mouseleave', stopAdjust);

    // Touch events with passive: false for preventDefault
    btn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startAdjust(amount);
    }, { passive: false });

    btn.addEventListener('touchend', (e) => {
      e.preventDefault();
      stopAdjust();
    });

    btn.addEventListener('touchcancel', (e) => {
      e.preventDefault();
      stopAdjust();
    });

    // Prevent context menu on long press
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

/**
 * Fixed dynamic acceleration using recursive setTimeout
 * This ensures the interval actually changes dynamically
 */
function startAdjust(amount) {
  // Prevent duplicate triggers
  if (adjustTimeout) return;

  currentAdjustAmount = amount;
  repeatSpeed = 150;

  // Execute immediately
  adjustTick(amount);

  // Show indicator
  elements.repeatIndicator.classList.add('visible');

  // Recursive function for dynamic speed adjustment
  function repeatLoop() {
    adjustTick(currentAdjustAmount);

    // Accelerate
    if (repeatSpeed > CONFIG.REPEAT_MIN_SPEED) {
      repeatSpeed = Math.max(CONFIG.REPEAT_MIN_SPEED, repeatSpeed - CONFIG.REPEAT_ACCELERATION);
    }

    adjustTimeout = setTimeout(repeatLoop, repeatSpeed);
  }

  // Start repeating after initial delay
  adjustTimeout = setTimeout(repeatLoop, CONFIG.REPEAT_START_DELAY);
}

function stopAdjust() {
  if (adjustTimeout) {
    clearTimeout(adjustTimeout);
    adjustTimeout = null;
  }
  elements.repeatIndicator.classList.remove('visible');
  repeatSpeed = 200;
}

function adjustTick(amount) {
  let current = parseInt(elements.tickInput.value) || CONFIG.MIN_TICK;
  let newTick = current + amount;

  // Clamp to valid range
  newTick = Math.min(Math.max(newTick, CONFIG.MIN_TICK), CONFIG.MAX_TICK);

  elements.tickInput.value = newTick.toString();
  updateDigitCounter();

  // Debounced conversion to prevent request spam
  debouncedConvert();
}

function resetTick() {
  elements.tickInput.value = CONFIG.MIN_TICK.toString();
  updateDigitCounter();
  doConvert();
}

/**
 * Debounced conversion - prevents server spam during rapid adjustments
 */
function debouncedConvert() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    doConvert();
  }, CONFIG.DEBOUNCE_DELAY);
}

// ==================== API Conversion ====================

async function doConvert() {
  const tick = elements.tickInput.value;
  const t = i18n[currentLang];

  // Validation
  if (tick.length !== 10 || !/^\d{10}$/.test(tick)) {
    showError(t.invalidInput);
    return;
  }

  // Prevent duplicate requests
  if (isConverting) return;
  isConverting = true;

  elements.convertBtn.disabled = true;
  elements.convertText.textContent = t.converting;

  try {
    // Use relative path for API endpoint [^32^][^36^]
    const res = await fetch(`${CONFIG.API_ENDPOINT}?tick=${tick}`);
    const data = await res.json();

    if (res.ok) {
      displayResult(data);
    } else {
      showError(t.outOfRange);
    }
  } catch (err) {
    console.error('Conversion error:', err);
    showError(t.serverError);
  } finally {
    isConverting = false;
    elements.convertBtn.disabled = false;
    elements.convertText.textContent = t.convert;
  }
}

function displayResult(data) {
  const t = i18n[currentLang];

  // Build result grid
  elements.resultGrid.innerHTML = `
        <div class="result-item">
            <div class="result-value">${data.year}</div>
            <div class="result-label">${t.year}</div>
        </div>
        <div class="result-item">
            <div class="result-value">${String(data.month).padStart(2, '0')}</div>
            <div class="result-label">${t.month}</div>
        </div>
        <div class="result-item">
            <div class="result-value">${String(data.day).padStart(2, '0')}</div>
            <div class="result-label">${t.day}</div>
        </div>
        <div class="result-item">
            <div class="result-value">${String(data.hour).padStart(2, '0')}</div>
            <div class="result-label">${t.hour}</div>
        </div>
        <div class="result-item">
            <div class="result-value">${String(data.minute).padStart(2, '0')}</div>
            <div class="result-label">${t.minute}</div>
        </div>
        <div class="result-item">
            <div class="result-value">${String(data.second).padStart(2, '0')}</div>
            <div class="result-label">${t.second}</div>
        </div>
    `;

  // Build full date display
  elements.fullDate.innerHTML = `
        <div class="highlight">${data.year}-${String(data.month).padStart(2, '0')}-${String(data.day).padStart(2, '0')} ${String(data.hour).padStart(2, '0')}:${String(data.minute).padStart(2, '0')}:${String(data.second).padStart(2, '0')}</div>
        <div style="margin-top: 0.5rem; font-size: 0.9rem;">
            ${t.index}: ${data.index} | ${t.dayOfYear}: ${data.dd}
        </div>
    `;

  elements.resultPanel.classList.remove('error');
  elements.resultPanel.classList.add('visible');
}

function showError(message) {
  elements.tickInput.classList.add('error');
  elements.tickInput.classList.remove('valid');
  elements.resultGrid.innerHTML = `<div class="error-message" style="grid-column: 1/-1;">${message}</div>`;
  elements.fullDate.innerHTML = '';
  elements.resultPanel.classList.add('error');
  elements.resultPanel.classList.add('visible');
}

// ==================== Service Worker (Optional PWA Support) ====================

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // Uncomment to enable PWA functionality
    // navigator.serviceWorker.register('./sw.js');
  });
}