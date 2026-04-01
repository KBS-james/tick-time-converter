// server.js
// Tick Time Converter - Hold-to-Repeat Buttons Version
// +1000000, -1000000, +1000, -1000, +1, -1 with repeat on hold

const http = require('http');
const fs = require('fs');
const url = require('url');

const PORT = process.env.PORT || 3000;
const JSON_FILE = 'tick_time.json';
const BASE_TICK = 1000000000;
const TICK_STEP = 10000;
const MIN_TICK = 1000000000;
const MAX_TICK = 1379600000;

let timeTable = [];

// Translations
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

function loadTimeTable() {
    console.log(`[SERVER] Loading ${JSON_FILE}...`);
    if (fs.existsSync(JSON_FILE)) {
        try {
            const data = fs.readFileSync(JSON_FILE, 'utf8');
            timeTable = JSON.parse(data);
            console.log(`✓ Loaded ${timeTable.length.toLocaleString()} entries`);
            return true;
        } catch (err) {
            console.error(`✗ Error:`, err.message);
        }
    } else {
        console.error(`✗ ${JSON_FILE} not found!`);
    }
    return false;
}

function tickToTime(tick) {
    const index = Math.floor((tick - BASE_TICK) / TICK_STEP);
    if (index < 0 || index >= timeTable.length) return null;

    const entry = timeTable[index];
    const year = entry.yy;
    const dd = entry.dd;
    const month = Math.floor(dd / 30) + 1;
    const day = dd - (month - 1) * 30;

    const tick_dif = tick - BASE_TICK;
    const day_dif = Math.floor(tick_dif / (24 * 60 * 6));
    const remaining = tick_dif - day_dif * (24 * 60 * 6);
    const hour = Math.floor(remaining / (60 * 6));
    const hour_remaining = remaining - hour * (60 * 6);
    const minute = Math.floor(hour_remaining / 6);
    const second = (hour_remaining - minute * 6) * 10;

    return {
        tick, year, month: Math.min(month, 12), day: Math.max(1, day),
        hour, minute, second, index, dd
    };
}

function generateDashboard() {
    const i18nJson = JSON.stringify(i18n).replace(/</g, '\\u003c');

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Tick Time Converter | 滴答时间转换器</title>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;700&family=Inter:wght@400;600;800&family=Noto+Sans+SC:wght@400;600;800&display=swap" rel="stylesheet">
    
    <style>
        :root {
            --bg-dark: #0a0a0f;
            --bg-card: #111118;
            --bg-elevated: #1a1a24;
            --accent-primary: #00f0ff;
            --accent-secondary: #ff006e;
            --accent-tertiary: #8338ec;
            --text-primary: #ffffff;
            --text-secondary: #a0a0b0;
            --border-color: #2a2a3a;
            --success: #00ff88;
            --error: #ff3333;
            --warning: #ffaa00;
            
            /* 安全区域变量 */
            --safe-area-top: env(safe-area-inset-top, 0px);
            --safe-area-bottom: env(safe-area-inset-bottom, 0px);
            --safe-area-left: env(safe-area-inset-left, 0px);
            --safe-area-right: env(safe-area-inset-right, 0px);
        }
        
        * { margin: 0; padding: 0; box-sizing: border-box; }
        
        html {
            /* 使用dvh动态视口高度，解决地址栏问题 [^18^] */
            height: 100dvh;
            height: -webkit-fill-available;
            overflow: hidden;
        }
        
        body {
            font-family: 'Inter', 'Noto Sans SC', sans-serif;
            background: var(--bg-dark);
            color: var(--text-primary);
            /* 使用dvh确保覆盖全屏 [^18^][^20^] */
            min-height: 100dvh;
            min-height: -webkit-fill-available;
            height: 100dvh;
            width: 100vw;
            overflow: hidden; /* 禁止滚动，应用内完全固定 */
            position: fixed; /* 固定布局防止地址栏影响 */
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            
            display: flex;
            align-items: center;
            justify-content: center;
            background-image: 
                radial-gradient(circle at 20% 50%, rgba(0, 240, 255, 0.03) 0%, transparent 50%),
                radial-gradient(circle at 80% 80%, rgba(255, 0, 110, 0.03) 0%, transparent 50%);
            
            /* 考虑安全区域，防止内容被刘海遮挡 [^21^][^23^] */
            padding-top: var(--safe-area-top);
            padding-bottom: var(--safe-area-bottom);
            padding-left: var(--safe-area-left);
            padding-right: var(--safe-area-right);
        }
        
        .grid-bg {
            position: fixed;
            top: 0; 
            left: 0; 
            width: 100%; 
            height: 100%;
            background-image: 
                linear-gradient(rgba(0, 240, 255, 0.03) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0, 240, 255, 0.03) 1px, transparent 1px);
            background-size: 50px 50px;
            pointer-events: none;
            z-index: -1;
        }
        
        /* 语言切换按钮调整位置，考虑安全区域 */
        .lang-switch {
            position: fixed;
            /* 使用safe-area-inset-top确保不被刘海遮挡 */
            top: calc(20px + var(--safe-area-top));
            right: calc(20px + var(--safe-area-right));
            display: flex;
            gap: 0.5rem;
            background: var(--bg-card);
            padding: 0.5rem;
            border-radius: 12px;
            border: 1px solid var(--border-color);
            z-index: 100;
        }
        
        .container {
            width: 100%;
            max-width: 600px;
            height: 100%; /* 填满可用高度 */
            max-height: 100dvh;
            padding: 1rem; /* 减小padding适应小屏幕 */
            display: flex;
            flex-direction: column;
            justify-content: center; /* 垂直居中 */
            overflow-y: auto; /* 内容过多时允许滚动 */
            scrollbar-width: none; /* 隐藏滚动条 [^14^] */
            -ms-overflow-style: none;
        }
        
        .container::-webkit-scrollbar {
            display: none;
        }
        
        header {
            text-align: center;
            margin-bottom: 1.5rem;
            /* 移除固定padding-top，由flex布局控制 */
            padding-top: 0;
            flex-shrink: 0;
        }
        
        h1 {
            font-size: clamp(1.5rem, 5vw, 2.5rem); /* 响应式字体 */
            font-weight: 800;
            background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 0.5rem;
        }
        
        .subtitle {
            color: var(--text-secondary);
            font-size: clamp(0.8rem, 3vw, 1rem);
            font-family: 'JetBrains Mono', monospace;
        }
        
        .card {
            background: var(--bg-card);
            border: 1px solid var(--border-color);
            border-radius: 16px;
            padding: clamp(1rem, 4vw, 2rem); /* 响应式padding */
            flex-shrink: 0;
            width: 100%;
        }
        
        /* 输入区域优化 */
        .input-group {
            margin-bottom: 1rem;
        }
        
        input {
            width: 100%;
            padding: 0.8rem;
            background: var(--bg-elevated);
            border: 2px solid var(--border-color);
            border-radius: 8px;
            color: var(--text-primary);
            font-family: 'JetBrains Mono', monospace;
            /* 移动端最小16px字体防止自动缩放 [^26^] */
            font-size: clamp(16px, 4vw, 1.5rem);
            text-align: center;
            letter-spacing: 0.1em;
            transition: all 0.3s;
        }
        
        /* 按钮网格优化 */
        .adjust-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 0.5rem;
            margin-bottom: 1rem;
        }
        
        .adjust-btn {
            padding: clamp(0.6rem, 3vw, 1rem) 0.3rem;
            background: var(--bg-elevated);
            border: 1px solid var(--border-color);
            border-radius: 8px;
            color: var(--text-secondary);
            font-size: clamp(0.75rem, 3vw, 0.9rem);
            cursor: pointer;
            transition: all 0.1s;
            font-family: 'JetBrains Mono', monospace;
            font-weight: 700;
            user-select: none;
            -webkit-user-select: none;
            touch-action: manipulation; /* 消除300ms延迟 [^14^] */
            -webkit-tap-highlight-color: transparent;
        }
        
        /* 防止图片拖拽（如果有图标）[^14^] */
        img {
            -webkit-touch-callout: none;
            -webkit-user-drag: none;
            user-select: none;
        }
        
        /* 结果面板优化 */
        .result-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 0.5rem;
        }
        
        .result-item {
            text-align: center;
            padding: clamp(0.5rem, 2vw, 1rem);
            background: var(--bg-card);
            border-radius: 8px;
            border: 1px solid var(--border-color);
        }
        
        .result-value {
            font-size: clamp(1.2rem, 4vw, 1.8rem);
            font-weight: 700;
            color: var(--accent-primary);
            font-family: 'JetBrains Mono', monospace;
        }
        
        /* 重复指示器位置调整 */
        .repeat-indicator {
            position: fixed;
            bottom: calc(20px + var(--safe-area-bottom));
            left: 50%;
            transform: translateX(-50%);
            background: var(--accent-primary);
            color: var(--bg-dark);
            padding: 0.5rem 1rem;
            border-radius: 100px;
            font-family: 'JetBrains Mono', monospace;
            font-size: 0.875rem;
            font-weight: 700;
            opacity: 0;
            transition: opacity 0.2s;
            pointer-events: none;
            z-index: 200;
        }
        
        /* 超小屏幕适配 */
        @media (max-height: 600px) {
            header {
                margin-bottom: 0.8rem;
            }
            .input-group {
                margin-bottom: 0.8rem;
            }
            .result-panel {
                margin-top: 0.8rem;
            }
        }
        
        @media (max-width: 380px) {
            .container {
                padding: 0.5rem;
            }
            .card {
                padding: 1rem;
                border-radius: 12px;
            }
        }
        
        /* 防止下拉刷新 [^14^] */
        body {
            overscroll-behavior: none;
        }
    </style>
</head>
<body>
    <!-- 内容保持不变，省略... -->
</body>
</html>
</head>
<body>
    <div class="lang-switch">
        <button class="lang-btn active" onclick="setLang('en')" id="btn-en">English</button>
        <button class="lang-btn" onclick="setLang('zh')" id="btn-zh">中文</button>
    </div>

    <div class="grid-bg"></div>
    
    <div class="container">
        <header>
            <h1 id="title">TICK TIME CONVERTER</h1>
            <p class="subtitle" id="subtitle">Hold buttons to repeat</p>
        </header>

        <div class="card">
            <div class="input-group">
                <label id="tickValue">Tick Value (10 digits)</label>
                <div class="input-wrapper">
                    <input 
                        type="text" 
                        id="tickInput" 
                        placeholder="1000000000" 
                        maxlength="10"
                        autocomplete="off"
                    >
                </div>
                <div class="digit-counter" id="digitCounter">0 / 10 digits</div>
            </div>

            <div class="adjust-grid">
                <button class="adjust-btn minus" 
                    onmousedown="startAdjust(-1000000)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(-1000000)" 
                    ontouchend="stopAdjust()">-1M</button>
                <button class="adjust-btn minus" 
                    onmousedown="startAdjust(-1000)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(-1000)" 
                    ontouchend="stopAdjust()">-1K</button>
                <button class="adjust-btn minus" 
                    onmousedown="startAdjust(-1)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(-1)" 
                    ontouchend="stopAdjust()">-1</button>
                
                <button class="adjust-btn plus" 
                    onmousedown="startAdjust(1000000)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(1000000)" 
                    ontouchend="stopAdjust()">+1M</button>
                <button class="adjust-btn plus" 
                    onmousedown="startAdjust(1000)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(1000)" 
                    ontouchend="stopAdjust()">+1K</button>
                <button class="adjust-btn plus" 
                    onmousedown="startAdjust(1)" 
                    onmouseup="stopAdjust()" 
                    onmouseleave="stopAdjust()"
                    ontouchstart="startAdjust(1)" 
                    ontouchend="stopAdjust()">+1</button>
                
                <button class="adjust-btn reset" onclick="resetTick()">Reset to Base (1000000000)</button>
            </div>

            <button class="convert-btn" id="convertBtn" onclick="doConvert()">
                <span id="convertText">Convert to DateTime</span>
            </button>

            <div class="result-panel" id="resultPanel">
                <div class="result-grid" id="resultGrid"></div>
                <div class="full-date" id="fullDate"></div>
            </div>

            <div class="info" id="info">
                Range: 1000000000 - 1379600000 | Epoch: 2022-01-01 to 2125-12-31
            </div>
        </div>
    </div>

    <div class="repeat-indicator" id="repeatIndicator">Holding...</div>

    <script>
        const i18n = ` + i18nJson + `;
        let currentLang = 'en';
        let isConverting = false;
        let adjustInterval = null;
        let adjustTimeout = null;
        let currentAdjustAmount = 0;
        let repeatSpeed = 200;
        const MIN_TICK = 1000000000;
        const MAX_TICK = 1379600000;

        const tickInput = document.getElementById('tickInput');
        const digitCounter = document.getElementById('digitCounter');
        const convertBtn = document.getElementById('convertBtn');
        const convertText = document.getElementById('convertText');
        const resultPanel = document.getElementById('resultPanel');
        const resultGrid = document.getElementById('resultGrid');
        const fullDate = document.getElementById('fullDate');
        const repeatIndicator = document.getElementById('repeatIndicator');

        function setLang(lang) {
            currentLang = lang;
            document.getElementById('btn-en').classList.toggle('active', lang === 'en');
            document.getElementById('btn-zh').classList.toggle('active', lang === 'zh');
            
            const t = i18n[lang];
            document.getElementById('title').textContent = t.title;
            document.getElementById('subtitle').textContent = t.subtitle;
            document.getElementById('tickValue').textContent = t.tickValue;
            
            if (!isConverting) {
                convertText.textContent = t.convert;
            }
            
            document.getElementById('info').textContent = 
                t.range + ': 1000000000 - 1379600000 | ' + t.epoch + ': 2022-01-01 ' + t.to + ' 2125-12-31';
            
            updateDigitCounter();
            localStorage.setItem('lang', lang);
        }

        function updateDigitCounter() {
            const len = tickInput.value.length;
            const t = i18n[currentLang];
            digitCounter.textContent = len + ' / 10 ' + t.digits;
            
            if (len === 10) {
                tickInput.classList.add('valid');
                tickInput.classList.remove('error');
                digitCounter.classList.add('valid');
                digitCounter.classList.remove('error');
            } else {
                tickInput.classList.remove('valid');
                digitCounter.classList.remove('valid');
                digitCounter.classList.add('error');
            }
        }

        // Input validation - only numbers
        tickInput.addEventListener('input', function(e) {
            let val = this.value.replace(/[^0-9]/g, '');
            if (val.length > 10) val = val.slice(0, 10);
            this.value = val;
            updateDigitCounter();
        });

        tickInput.addEventListener('keypress', function(e) {
            if (!/[0-9]/.test(e.key)) {
                e.preventDefault();
                return false;
            }
        });

        tickInput.addEventListener('paste', function(e) {
            e.preventDefault();
            const pasted = (e.clipboardData || window.clipboardData).getData('text');
            const numbers = pasted.replace(/[^0-9]/g, '').slice(0, 10);
            this.value = numbers;
            updateDigitCounter();
        });

        tickInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                doConvert();
            }
        });

        // Hold-to-repeat functionality
        function startAdjust(amount) {
            currentAdjustAmount = amount;
            
            // Do first adjustment immediately
            adjustTick(amount);
            
            // Show indicator
            repeatIndicator.classList.add('visible');
            
            // Start repeating after initial delay
            adjustTimeout = setTimeout(() => {
                repeatSpeed = 150; // Initial repeat speed
                adjustInterval = setInterval(() => {
                    adjustTick(currentAdjustAmount);
                    // Speed up after holding longer
                    if (repeatSpeed > 50) repeatSpeed -= 10;
                }, repeatSpeed);
            }, 400);
        }

        function stopAdjust() {
            clearTimeout(adjustTimeout);
            clearInterval(adjustInterval);
            repeatIndicator.classList.remove('visible');
            repeatSpeed = 200;
        }

        function adjustTick(amount) {
            let current = parseInt(tickInput.value) || MIN_TICK;
            let newTick = current + amount;
            
            // Clamp to valid range
            if (newTick > MAX_TICK) newTick = MAX_TICK;
            if (newTick < MIN_TICK) newTick = MIN_TICK;
            
            tickInput.value = newTick.toString();
            updateDigitCounter();
            
            // Auto-convert on adjust
            doConvert();
        }

        function resetTick() {
            tickInput.value = MIN_TICK.toString();
            updateDigitCounter();
            doConvert();
        }

        async function doConvert() {
            const tick = tickInput.value;
            const t = i18n[currentLang];
            
            if (tick.length !== 10 || !/^\\d{10}$/.test(tick)) {
                tickInput.classList.add('error');
                tickInput.classList.remove('valid');
                resultGrid.innerHTML = '<div class="error-message" style="grid-column: 1/-1;">' + t.invalidInput + '</div>';
                fullDate.innerHTML = '';
                resultPanel.classList.add('error');
                resultPanel.classList.add('visible');
                return;
            }

            if (isConverting) return;
            isConverting = true;
            
            convertBtn.disabled = true;
            convertText.textContent = t.converting;

            try {
                const res = await fetch('/api/tick?tick=' + tick);
                const data = await res.json();

                if (res.ok) {
                    resultGrid.innerHTML = 
                        '<div class="result-item">' +
                            '<div class="result-value">' + data.year + '</div>' +
                            '<div class="result-label">' + t.year + '</div>' +
                        '</div>' +
                        '<div class="result-item">' +
                            '<div class="result-value">' + String(data.month).padStart(2,'0') + '</div>' +
                            '<div class="result-label">' + t.month + '</div>' +
                        '</div>' +
                        '<div class="result-item">' +
                            '<div class="result-value">' + String(data.day).padStart(2,'0') + '</div>' +
                            '<div class="result-label">' + t.day + '</div>' +
                        '</div>' +
                        '<div class="result-item">' +
                            '<div class="result-value">' + String(data.hour).padStart(2,'0') + '</div>' +
                            '<div class="result-label">' + t.hour + '</div>' +
                        '</div>' +
                        '<div class="result-item">' +
                            '<div class="result-value">' + String(data.minute).padStart(2,'0') + '</div>' +
                            '<div class="result-label">' + t.minute + '</div>' +
                        '</div>' +
                        '<div class="result-item">' +
                            '<div class="result-value">' + String(data.second).padStart(2,'0') + '</div>' +
                            '<div class="result-label">' + t.second + '</div>' +
                        '</div>';

                    fullDate.innerHTML = 
                        '<div class="highlight">' + data.year + '-' + 
                        String(data.month).padStart(2,'0') + '-' + 
                        String(data.day).padStart(2,'0') + ' ' +
                        String(data.hour).padStart(2,'0') + ':' + 
                        String(data.minute).padStart(2,'0') + ':' + 
                        String(data.second).padStart(2,'0') + '</div>' +
                        '<div style="margin-top: 0.5rem; font-size: 0.9rem;">' +
                        t.index + ': ' + data.index + ' | ' + t.dayOfYear + ': ' + data.dd +
                        '</div>';

                    resultPanel.classList.remove('error');
                } else {
                    resultGrid.innerHTML = '<div class="error-message" style="grid-column: 1/-1;">' + 
                        t.outOfRange + '</div>';
                    fullDate.innerHTML = '';
                    resultPanel.classList.add('error');
                }
                resultPanel.classList.add('visible');
            } catch (err) {
                resultGrid.innerHTML = '<div class="error-message" style="grid-column: 1/-1;">' + t.serverError + '</div>';
                fullDate.innerHTML = '';
                resultPanel.classList.add('error');
                resultPanel.classList.add('visible');
            } finally {
                isConverting = false;
                convertBtn.disabled = false;
                convertText.textContent = t.convert;
            }
        }

        // Prevent context menu on hold buttons (for mobile)
        document.querySelectorAll('.adjust-btn').forEach(btn => {
            btn.addEventListener('contextmenu', e => e.preventDefault());
        });

        // Initialize
        const savedLang = localStorage.getItem('lang') || 'en';
        setLang(savedLang);
        
        tickInput.value = MIN_TICK.toString();
        updateDigitCounter();
        setTimeout(doConvert, 100);
    </script>
</body>
</html>`;
}

// HTTP Server
const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    const pathname = parsedUrl.pathname;
    const query = parsedUrl.query;

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (pathname === '/api/tick') {
        const tick = parseInt(query.tick);

        if (isNaN(tick)) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'invalid' }));
            return;
        }

        const result = tickToTime(tick);
        if (!result) {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'out_of_range' }));
            return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
        return;
    }

    if (pathname === '/' || pathname === '/index.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(generateDashboard());
        return;
    }

    res.writeHead(404);
    res.end('Not found');
});

// Start
console.clear();
console.log("╔════════════════════════════════════════════════════════════╗");
console.log("║     TICK TIME CONVERTER - HOLD TO REPEAT                   ║");
console.log("║     +1M/+1K/+1 | -1M/-1K/-1 | Hold buttons to repeat       ║");
console.log("╚════════════════════════════════════════════════════════════╝\n");

if (!loadTimeTable()) {
    console.error("\n✗ Failed to load tick_time.json");
    process.exit(1);
}

server.listen(PORT, () => {
    console.log(`\n✓ Server running at: http://localhost:${PORT}`);
    console.log(`\nControls:`);
    console.log(`  Hold +1M/-1M  : Adjust by 1,000,000 (fast)`);
    console.log(`  Hold +1K/-1K  : Adjust by 1,000 (medium)`);
    console.log(`  Hold +1/-1    : Adjust by 1 (slow)`);
    console.log(`  Reset button  : Jump to base (1000000000)`);
    console.log(`\nPress Ctrl+C to stop`);
});