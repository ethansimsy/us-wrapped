const stage = document.querySelector('#stage');
const progress = document.querySelector('#progress');
const prev = document.querySelector('#prev');
const next = document.querySelector('#next');
const gesture = document.querySelector('#gesture');
const experience = document.querySelector('#experience');

const LOCK_DURING_ANIMATIONS = false;

const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
);

let recap;
let index = -1;
let sections = [];
let scrollFrame = null;

let phase = 'waiting';
let moveTarget = null;
let moveTimer = null;
let unlockTimer = null;
let sequence = 0;

let soundEnabled = false;
let audioContext = null;
let masterGain = null;
let startOverlay = null;
let soundToggle = null;

const revealed = new Set();

function el(tag, className, value) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (value !== undefined && value !== null) {
        element.textContent = String(value);
    }

    return element;
}

function add(parent, tag, className, value) {
    const element = el(tag, className, value);
    parent.append(element);
    return element;
}

function heading(slide, data, tag = 'h2') {
    add(slide, 'p', 'eyebrow', data.eyebrow);
    add(slide, tag, '', data.title);
}

function body(slide, data) {
    if (data.body) {
        add(slide, 'p', 'body', data.body);
    }
}

function countDays(data) {
    if (!data.startDate || !data.endDate) {
        return data.value;
    }

    const a = Date.parse(data.startDate + 'T00:00:00Z');
    const b = Date.parse(data.endDate + 'T00:00:00Z');

    if (
        !Number.isFinite(a) ||
        !Number.isFinite(b) ||
        b < a
    ) {
        return data.value;
    }

    return Math.floor(
        (b - a) / 86400000
    ).toLocaleString('en-GB');
}

function makeSlide(data, slideIndex) {
    const allowed = [
        'cover',
        'number',
        'photo',
        'stats',
        'memories',
        'reveal',
        'constellation',
        'scratch',
        'rewind',
        'letter',
        'end',
        'heartbeat',
        'world',
        'envelope',
        'mosaic',
        'gifts',
    ];

    const type = allowed.includes(data.type)
        ? data.type
        : 'letter';

    const slide = el('article', 'slide ' + type);

    slide.dataset.theme = type;

    slide.setAttribute(
        'aria-label',
        data.title
            ? String(data.title).replace(/\n/g, ' ')
            : 'Recap page ' + (slideIndex + 1)
    );

    if (type === 'cover') {
        add(slide, 'p', 'eyebrow', data.eyebrow);

        const main = add(slide, 'div', 'cover-main');

        add(main, 'div', 'cover-mark', '&');

        const title = add(main, 'h1', 'cover-title');

        String(data.title || '')
            .split('\n')
            .forEach(line => {
                add(title, 'span', 'cover-title-line', line);
            });

        add(main, 'p', 'subtitle', data.subtitle);

        const names = add(slide, 'div', 'names');

        add(names, 'span', '', recap.names);
        add(names, 'span', '', recap.year);

    } else if (type === 'number') {
        add(slide, 'p', 'eyebrow', data.eyebrow);
        add(slide, 'p', 'number-value', countDays(data));
        add(slide, 'p', 'unit', data.unit);
        add(slide, 'h2', '', data.title);

        body(slide, data);

    } else if (type === 'photo') {
        heading(slide, data);

        const figure = add(slide, 'figure', 'photo-frame');

        const placeholder = () => {
            const block = add(
                figure,
                'div',
                'photo-placeholder',
                'Photo goes here'
            );

            block.setAttribute('role', 'img');
            block.setAttribute(
                'aria-label',
                'No photo added yet'
            );
        };

        if (
            data.image &&
            /^[a-zA-Z0-9 _.-]+$/.test(data.image)
        ) {
            const img = add(figure, 'img', '');

            img.alt =
                data.alt ||
                data.caption ||
                'A photo from our year';

            img.loading = 'lazy';
            img.decoding = 'async';

            img.src =
                './photos/' +
                encodeURIComponent(data.image);

            img.addEventListener('error', () => {
                img.remove();

                const block = el(
                    'div',
                    'photo-placeholder',
                    'Photo unavailable'
                );

                figure.prepend(block);
            });

        } else {
            placeholder();
        }

        add(
            figure,
            'figcaption',
            'photo-caption',
            data.caption
        );

        body(slide, data);

    } else if (type === 'stats') {
        heading(slide, data);

        const grid = add(slide, 'div', 'stats-grid');

        for (const item of data.items || []) {
            const cell = add(grid, 'div', 'stat');

            add(cell, 'div', 'stat-value', item.value);
            add(cell, 'div', 'stat-label', item.label);
        }

    } else if (type === 'memories') {
        heading(slide, data);

        const list = add(slide, 'div', 'memory-list');

        (data.items || []).forEach((item, i) => {
            const row = add(list, 'div', 'memory');

            add(
                row,
                'span',
                'memory-number',
                String(i + 1).padStart(2, '0')
            );

            const text = add(row, 'div', '');

            add(text, 'h3', '', item.title);
            add(text, 'p', '', item.body);
        });

    } else if (type === 'reveal') {
        heading(slide, data);

        const show = () => {
            add(slide, 'div', 'award', data.award);
            body(slide, data);
        };

        if (revealed.has(slideIndex)) {
            show();

        } else {
            const button = add(
                slide,
                'button',
                'reveal-button',
                'Reveal award'
            );

            button.addEventListener('click', () => {
                if (phase !== 'ready') return;

                revealed.add(slideIndex);
                button.remove();

                show();
                soundCue(0, 'reveal');
                scheduleUpdate();
            });
        }

    } else if (type === 'constellation') {
        makeConstellation(slide, data);

    } else if (type === 'scratch') {
        makeScratchCard(slide, data);

    } else if (type === 'rewind') {
        makeRewind(slide, data);

    } else if (type === 'heartbeat') {
    makeHeartbeat(slide, data);

    } else if (type === 'world') {
        makeWorld(slide, data);

    } else if (type === 'envelope') {
        makeEnvelope(slide, data);

    } else if (type === 'mosaic') {
        makeMosaic(slide, data);

    } else if (type === 'gifts') {
        makeGifts(slide, data);

    } else if (type === 'end') {
        add(slide, 'div', 'cover-mark', '&');

        heading(slide, data, 'h1');

        add(slide, 'p', 'subtitle', data.subtitle);

        const restart = add(
            slide,
            'button',
            'restart',
            'Relive the year'
        );

        restart.addEventListener('click', () => {
            if (phase !== 'ready') return;

            revealed.clear();

            renderSlides();
            playPage(0);

            stage.focus({
                preventScroll: true
            });
        });

    } else {
        heading(slide, data);
        body(slide, data);

        if (data.signature) {
            add(slide, 'p', 'signature', data.signature);
        }
    }

    return slide;
}

// ========================================
// INTERACTIVE RECAP SLIDES
// ========================================

function memoryImage(parent, filename) {
    if (!filename || !/^[a-zA-Z0-9 _.-]+$/.test(filename)) {
        return null;
    }

    const image = add(parent, 'img', '');

    image.src = './photos/' + encodeURIComponent(filename);
    image.alt = 'A memory from our year';
    image.decoding = 'async';

    image.addEventListener('error', () => {
        image.hidden = true;
    });

    return image;
}

function celebrate(parent) {
    if (reduceMotion.matches) return;

    const burst = add(parent, 'div', 'celebration');

    const colours = [
        '#ff9bc8',
        '#ffe68c',
        '#c1a2ff',
        '#ffffff'
    ];

    for (let i = 0; i < 32; i++) {
        const particle = add(burst, 'span', 'particle');

        const angle = Math.random() * Math.PI * 2;
        const distance = 60 + Math.random() * 150;

        particle.style.setProperty(
            '--x',
            Math.cos(angle) * distance + 'px'
        );

        particle.style.setProperty(
            '--y',
            Math.sin(angle) * distance + 'px'
        );

        particle.style.background =
            colours[i % colours.length];

        particle.style.animationDelay =
            Math.random() * 150 + 'ms';
    }

    setTimeout(() => burst.remove(), 1800);
}


// ========================================
// OUR CONSTELLATION
// ========================================

function makeConstellation(slide, data) {
    heading(slide, data);

    const scene = add(
        slide,
        'div',
        'constellation-scene'
    );

    const sky = add(scene, 'div', 'constellation-sky');

    const items = (data.items || []).slice(0, 6);
    const discovered = new Set();

    const positions = [
        [19, 25],
        [48, 12],
        [79, 32],
        [62, 61],
        [25, 77],
        [83, 85]
    ];

    // Background stars.

    for (let i = 0; i < 55; i++) {
        const star = add(sky, 'span', 'ambient-star');

        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';

        star.style.setProperty(
            '--star-size',
            1 + Math.random() * 2 + 'px'
        );

        star.style.animationDelay =
            Math.random() * 5 + 's';
    }

    // Connect the main stars.

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');

    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('constellation-lines');

    items.forEach((item, i) => {
        if (i === 0) return;

        const line = document.createElementNS(ns, 'line');

        line.setAttribute('x1', positions[i - 1][0]);
        line.setAttribute('y1', positions[i - 1][1]);
        line.setAttribute('x2', positions[i][0]);
        line.setAttribute('y2', positions[i][1]);

        svg.append(line);
    });

    sky.append(svg);

    const counter = add(
        scene,
        'p',
        'constellation-counter',
        `0 / ${items.length} memories discovered`
    );

    const detail = add(
        scene,
        'div',
        'constellation-detail'
    );

    detail.setAttribute('aria-live', 'polite');

    add(detail, 'h3', '', 'Every star tells a story.');

    add(
        detail,
        'p',
        '',
        'Tap a glowing star to discover a memory.'
    );

    items.forEach((item, i) => {
        const star = add(
            sky,
            'button',
            'memory-star',
            '✦'
        );

        star.type = 'button';

        star.style.left = positions[i][0] + '%';
        star.style.top = positions[i][1] + '%';
        star.style.animationDelay = i * 250 + 'ms';

        star.setAttribute(
            'aria-label',
            `Discover memory ${i + 1}`
        );

        star.addEventListener('click', () => {
            if (phase !== 'ready') return;

            const alreadyDiscovered = discovered.has(i);

            discovered.add(i);

            star.classList.add('discovered');

            sky.querySelectorAll('.memory-star')
                .forEach(node => {
                    node.classList.remove('selected');
                });

            star.classList.add('selected');

            detail.replaceChildren();

            memoryImage(detail, item.image);

            add(detail, 'h3', '', item.title);
            add(detail, 'p', '', item.body);

            detail.classList.remove('memory-pop');
            void detail.offsetWidth;
            detail.classList.add('memory-pop');

            counter.textContent =
                `${discovered.size} / ${items.length} memories discovered`;

            soundCue(0, 'reveal');

            if (
                !alreadyDiscovered &&
                discovered.size === items.length
            ) {
                counter.textContent =
                    'You found every memory! ♡';

                celebrate(scene);
                soundCue(180, 'complete');
            }
        });
    });

    body(slide, data);
}


// ========================================
// SCRATCH TO REVEAL
// ========================================

function makeScratchCard(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'scratch-scene');
    const card = add(scene, 'div', 'scratch-card');

    const secret = add(card, 'div', 'scratch-secret');

    add(secret, 'span', 'scratch-heart', '♥');

    add(
        secret,
        'h3',
        '',
        data.message || 'I choose you.'
    );

    add(secret, 'p', '', data.secret);

    const canvas = add(card, 'canvas', 'scratch-canvas');

    canvas.width = 600;
    canvas.height = 420;

    const ctx = canvas.getContext('2d');

    const status = add(
        scene,
        'p',
        'scratch-status',
        'Use your finger to uncover the surprise.'
    );

    const track = add(scene, 'div', 'scratch-track');
    const fill = add(track, 'div', 'scratch-fill');

    const alternative = add(
        scene,
        'button',
        'scratch-alternative',
        'Reveal without scratching'
    );

    alternative.type = 'button';

    let scratching = false;
    let finished = false;
    let lastPoint = null;
    let lastSound = 0;
    let strokes = 0;

    function reveal() {
        if (finished) return;

        finished = true;
        scratching = false;

        canvas.classList.add('scratched');
        fill.style.width = '100%';

        status.textContent = 'Just for you. ♡';

        alternative.hidden = true;

        secret.classList.add('memory-pop');

        celebrate(scene);

        soundCue(0, 'reveal');
        soundCue(220, 'complete');
    }

    alternative.addEventListener('click', () => {
        if (phase === 'ready') reveal();
    });

    if (!ctx) {
        canvas.hidden = true;
        return;
    }

    // Metallic scratch coating.

    const gradient = ctx.createLinearGradient(
        0, 0, 600, 420
    );

    gradient.addColorStop(0, '#a9a5bc');
    gradient.addColorStop(0.35, '#e9e6f1');
    gradient.addColorStop(0.65, '#aaa5bd');
    gradient.addColorStop(1, '#d6d1e3');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 600, 420);

    for (let i = 0; i < 1400; i++) {
        ctx.fillStyle = 'rgba(255,255,255,0.15)';

        ctx.fillRect(
            Math.random() * 600,
            Math.random() * 420,
            2,
            2
        );
    }

    ctx.fillStyle = '#52445e';
    ctx.textAlign = 'center';
    ctx.font = 'bold 85px Arial';
    ctx.fillText('♡', 300, 170);

    ctx.font = 'bold 32px Arial';
    ctx.fillText('SCRATCH HERE', 300, 245);

    ctx.font = '22px Arial';
    ctx.fillText('A little surprise awaits', 300, 288);

    ctx.globalCompositeOperation = 'destination-out';

    function point(event) {
        const bounds = canvas.getBoundingClientRect();

        return {
            x: (event.clientX - bounds.left)
                * canvas.width / bounds.width,

            y: (event.clientY - bounds.top)
                * canvas.height / bounds.height
        };
    }

    function checkProgress() {
        const pixels = ctx.getImageData(
            0, 0, canvas.width, canvas.height
        ).data;

        let cleared = 0;
        let sampled = 0;

        for (let i = 3; i < pixels.length; i += 64) {
            sampled++;

            if (pixels[i] < 128) cleared++;
        }

        const percentage = cleared / sampled * 100;

        fill.style.width =
            Math.min(100, percentage / 0.55) + '%';

        if (percentage >= 55) reveal();
    }

    function scratch(event) {
        if (
            !scratching ||
            finished ||
            phase !== 'ready'
        ) return;

        const current = point(event);

        ctx.lineWidth = 65;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();

        ctx.moveTo(
            lastPoint?.x ?? current.x,
            lastPoint?.y ?? current.y
        );

        ctx.lineTo(current.x, current.y);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(current.x, current.y, 32, 0, Math.PI * 2);
        ctx.fill();

        lastPoint = current;

        if (performance.now() - lastSound > 160) {
            soundCue(0, 'tick', strokes);
            lastSound = performance.now();
        }

        if (++strokes % 8 === 0) {
            checkProgress();
        }
    }

    canvas.addEventListener('pointerdown', event => {
        if (phase !== 'ready' || finished) return;

        event.preventDefault();

        scratching = true;
        lastPoint = point(event);

        canvas.setPointerCapture(event.pointerId);

        scratch(event);
    });

    canvas.addEventListener('pointermove', scratch);

    function stopScratch() {
        scratching = false;
        lastPoint = null;

        if (!finished) checkProgress();
    }

    canvas.addEventListener('pointerup', stopScratch);
    canvas.addEventListener('pointercancel', stopScratch);

    body(slide, data);
}


// ========================================
// MEMORY REWIND
// ========================================

function makeRewind(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'rewind-scene');

    const photos = (data.photos || []).filter(photo => {
        return photo.image &&
            /^[a-zA-Z0-9 _.-]+$/.test(photo.image);
    });

    const film = add(scene, 'div', 'rewind-film');
    const viewport = add(film, 'div', 'rewind-viewport');

    const image = add(viewport, 'img', 'rewind-image');

    image.alt = 'A photograph from our year';

    const display = add(
        scene,
        'div',
        'rewind-display',
        '2026 — OUR MEMORIES'
    );

    const caption = add(
        scene,
        'p',
        'rewind-caption',
        'Ready to go back in time?'
    );

    const button = add(
        scene,
        'button',
        'rewind-button',
        '▶  Rewind our year'
    );

    button.type = 'button';

    let running = false;

    if (!photos.length) {
        image.hidden = true;
        caption.textContent = 'Add your photographs first.';
        button.hidden = true;
        return;
    }

    // Preload the photographs for a smoother reel.

    photos.forEach(photo => {
        const preload = new Image();

        preload.src =
            './photos/' + encodeURIComponent(photo.image);
    });

    function showPhoto(photo) {
        image.src =
            './photos/' + encodeURIComponent(photo.image);

        image.alt = photo.caption || 'A memory together';
    }

    showPhoto(photos[0]);

    button.addEventListener('click', () => {
        if (running || phase !== 'ready') return;

        running = true;

        const run = sequence;

        button.textContent = 'Rewinding…';

        scene.classList.add('rewinding');

        caption.textContent =
            'All those moments, all over again.';

        const total = 32;
        let frame = 0;

        function finish() {
            running = false;

            scene.classList.remove('rewinding');

            button.textContent = '↻ Play again';
        }

        function tick() {
            // Stop if the viewer leaves this slide.

            if (
                run !== sequence ||
                sections[index] !== slide
            ) {
                finish();
                return;
            }

            if (
                frame >= total ||
                reduceMotion.matches
            ) {
                const finalPhoto =
                    photos[photos.length - 1];

                showPhoto(finalPhoto);

                display.textContent =
                    'A MEMORY WORTH KEEPING';

                caption.textContent =
                    finalPhoto.caption ||
                    data.finalMessage ||
                    'I would do it all again with you.';

                finish();

                celebrate(scene);

                soundCue(0, 'reveal');
                soundCue(220, 'complete');

                return;
            }

            showPhoto(photos[frame % photos.length]);

            display.textContent =
                'FRAME ' +
                String(frame + 1).padStart(3, '0');

            soundCue(0, 'tick', frame);

            frame++;

            const progress = frame / total;

            const delay =
                100 + Math.pow(progress, 4) * 850;

            setTimeout(tick, delay);
        }

        tick();
    });

    body(slide, data);
}

// ========================================
// HOLD MY HEART
// ========================================

function makeHeartbeat(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'special-scene heartbeat-scene');
    const button = add(scene, 'button', 'heart-button', '♥');

    button.type = 'button';
    button.setAttribute('aria-label', 'Hold to unlock my heart');

    const track = add(scene, 'div', 'heart-track');
    const fill = add(track, 'div', 'heart-fill');

    const hint = add(
        scene,
        'p',
        'special-hint',
        'Hold your finger on my heart'
    );

    const message = add(scene, 'div', 'special-message');

    message.hidden = true;

    let holding = false;
    let finished = false;
    let started = 0;
    let frame = null;
    let run = 0;

    function unlock() {
        if (finished) return;

        finished = true;
        holding = false;

        cancelAnimationFrame(frame);

        fill.style.width = '100%';

        button.classList.remove('holding');
        button.classList.add('heart-unlocked');

        hint.textContent = 'It belongs to you.';

        add(message, 'h3', '', data.message);
        add(message, 'p', '', data.secret);

        message.hidden = false;
        message.classList.add('memory-pop');

        celebrate(scene);
        soundCue(0, 'reveal');
        soundCue(250, 'complete');

        if (navigator.vibrate) {
            navigator.vibrate([80, 60, 120]);
        }
    }

    function tick(now) {
        if (!holding || finished) return;

        if (
            run !== sequence ||
            !slide.classList.contains('is-active')
        ) {
            stop();
            return;
        }

        const amount = Math.min(
            1,
            (now - started) / 2500
        );

        fill.style.width = amount * 100 + '%';

        button.style.setProperty(
            '--heart-scale',
            1 + amount * .25
        );

        hint.textContent =
            Math.floor(amount * 100) + '% of my heart';

        if (amount >= 1) {
            unlock();
            return;
        }

        frame = requestAnimationFrame(tick);
    }

    function start(event) {
        if (phase !== 'ready' || finished || holding) return;

        if (event.cancelable) event.preventDefault();

        holding = true;
        started = performance.now();
        run = sequence;

        button.classList.add('holding');

        soundCue(0, 'hero');

        frame = requestAnimationFrame(tick);
    }

    function stop() {
        if (finished) return;

        holding = false;

        cancelAnimationFrame(frame);

        button.classList.remove('holding');

        button.style.setProperty('--heart-scale', 1);

        fill.style.width = '0%';

        hint.textContent = 'Keep holding to unlock';
    }

    button.addEventListener('pointerdown', event => {
        button.setPointerCapture(event.pointerId);
        start(event);
    });

    button.addEventListener('pointerup', stop);
    button.addEventListener('pointercancel', stop);
    button.addEventListener('lostpointercapture', stop);

    button.addEventListener('keydown', event => {
        if (event.key === ' ' || event.key === 'Enter') {
            start(event);
        }
    });

    button.addEventListener('keyup', event => {
        if (event.key === ' ' || event.key === 'Enter') {
            stop();
        }
    });

    const alternative = add(
        scene,
        'button',
        'special-link',
    );

    alternative.addEventListener('click', () => {
        if (phase !== 'ready') return;

        unlock();
        alternative.hidden = true;
    });

    body(slide, data);
}


// ========================================
// OUR WORLD
// ========================================

function makeWorld(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'special-scene world-scene');
    const map = add(scene, 'div', 'world-map');

    const locations = data.locations || [];

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');

    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('world-lines');

    map.append(svg);

    const route = document.createElementNS(ns, 'polyline');

    route.setAttribute(
        'points',
        locations.map(place => {
            return `${place.x},${place.y}`;
        }).join(' ')
    );

    svg.append(route);

    const detail = add(scene, 'div', 'world-detail');

    detail.setAttribute('aria-live', 'polite');

    add(detail, 'h3', '', 'Our adventures.');

    add(
        detail,
        'p',
        '',
        'Choose a destination to revisit a memory.'
    );

    locations.forEach((place, i) => {
        const pin = add(map, 'button', 'world-pin');

        pin.type = 'button';

        pin.style.left = place.x + '%';
        pin.style.top = place.y + '%';

        pin.setAttribute('aria-label', place.name);

        add(pin, 'span', 'world-pin-dot', '♥');
        add(pin, 'span', 'world-pin-name', place.name);

        pin.addEventListener('click', () => {
            if (phase !== 'ready') return;

            map.querySelectorAll('.world-pin')
                .forEach(node => {
                    node.classList.remove('selected');
                });

            pin.classList.add('selected');

            detail.replaceChildren();

            memoryImage(detail, place.image);

            add(detail, 'h3', '', place.name);
            add(detail, 'p', '', place.body);

            detail.classList.remove('memory-pop');
            void detail.offsetWidth;
            detail.classList.add('memory-pop');

            soundCue(0, 'reveal');
        });
    });

    body(slide, data);
}


// ========================================
// LETTER FROM THE FUTURE
// ========================================

function makeEnvelope(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'special-scene envelope-scene');

    const envelope = add(scene, 'button', 'envelope-button');

    envelope.type = 'button';

    envelope.setAttribute(
        'aria-label',
        'Open your letter from the future'
    );

    add(envelope, 'span', 'envelope-paper', '2027');
    add(envelope, 'span', 'envelope-front');
    add(envelope, 'span', 'envelope-flap');
    add(envelope, 'span', 'envelope-seal', '♥');

    const hint = add(
        scene,
        'p',
        'special-hint',
        'A letter addressed to you. Tap to open.'
    );

    const letter = add(scene, 'div', 'future-letter');

    letter.hidden = true;

    add(letter, 'h3', '', data.greeting || 'My love,');
    add(letter, 'p', '', data.letter);
    add(letter, 'span', 'future-signature', data.signature);

    let opened = false;

    envelope.addEventListener('click', () => {
        if (phase !== 'ready' || opened) return;

        opened = true;

        envelope.classList.add('opened');

        hint.textContent = 'Opening your letter…';

        soundCue(0, 'hero');

        setTimeout(() => {
            envelope.hidden = true;
            hint.hidden = true;

            letter.hidden = false;
            letter.classList.add('memory-pop');

            if (slide.classList.contains('is-active')) {
                soundCue(0, 'reveal');
            }

        }, reduceMotion.matches ? 0 : 1300);
    });
}


// ========================================
// HEART PHOTO MOSAIC
// ========================================

function makeMosaic(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'special-scene mosaic-scene');
    const mosaic = add(scene, 'div', 'heart-mosaic');

    const photos = (data.photos || []).filter(name => {
        return typeof name === 'string' &&
            /^[a-zA-Z0-9 _.-]+$/.test(name);
    });

    const size = 17;
    const tiles = [];

    // Mathematical heart shape.

    for (let row = 0; row < size; row++) {
        for (let col = 0; col < size; col++) {
            const x = (col - 8) / 6.8;
            const y = (7.5 - row) / 6.8;

            const inside = Math.pow(
                x * x + y * y - 1,
                3
            ) - x * x * y * y * y <= 0;

            if (!inside) continue;

            const tile = add(mosaic, 'div', 'mosaic-tile');

            tile.style.gridColumn = col + 1;
            tile.style.gridRow = row + 1;

            tiles.push(tile);
        }
    }

    // Randomise the order in which photographs arrive.

    for (let i = tiles.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
    }

    tiles.forEach((tile, i) => {
        if (photos.length) {
            const image = memoryImage(
                tile,
                photos[i % photos.length]
            );

            if (image) image.loading = 'lazy';
        }

        tile.style.setProperty(
            '--tile-delay',
            i * 24 + 'ms'
        );

        tile.style.setProperty(
            '--fly-x',
            (Math.random() * 300 - 150) + 'px'
        );

        tile.style.setProperty(
            '--fly-y',
            (Math.random() * 300 - 150) + 'px'
        );
    });

    const caption = add(
        scene,
        'p',
        'mosaic-caption',
        data.message
    );

    caption.hidden = true;

    const button = add(
        scene,
        'button',
        'special-button',
        'Bring our memories together'
    );

    button.type = 'button';

    let playing = false;

    button.addEventListener('click', () => {
        if (phase !== 'ready' || playing) return;

        playing = true;

        caption.hidden = true;
        button.hidden = true;

        mosaic.classList.remove('assembled');

        void mosaic.offsetWidth;

        mosaic.classList.add('assembled');

        soundCue(0, 'hero');

        const run = sequence;

        setTimeout(() => {
            playing = false;

            caption.hidden = false;
            caption.classList.add('memory-pop');

            button.textContent = 'Watch again';
            button.hidden = false;

            if (run === sequence) {
                celebrate(scene);
                soundCue(0, 'reveal');
            }

        }, reduceMotion.matches
            ? 0
            : tiles.length * 24 + 900
        );
    });
}


// ========================================
// UNWRAP YOUR GIFTS
// ========================================

function makeGifts(slide, data) {
    heading(slide, data);

    const scene = add(slide, 'div', 'special-scene gifts-scene');
    const grid = add(scene, 'div', 'gift-grid');

    const items = (data.items || []).slice(0, 3);

    const opened = new Set();

    const detail = add(scene, 'div', 'gift-detail');

    detail.setAttribute('aria-live', 'polite');

    add(detail, 'h3', '', 'Three little promises.');

    add(
        detail,
        'p',
        '',
        'Choose a present to see what is inside.'
    );

    const counter = add(
        scene,
        'p',
        'special-hint',
        `0 of ${items.length} opened`
    );

    items.forEach((item, i) => {
        const gift = add(grid, 'button', `gift gift-${i + 1}`);

        gift.type = 'button';

        gift.setAttribute(
            'aria-label',
            `Open present ${i + 1}`
        );

        add(gift, 'span', 'gift-bow', '∞');
        add(gift, 'span', 'gift-box');
        add(gift, 'span', 'gift-lid');
        add(gift, 'span', 'gift-ribbon');
        add(gift, 'span', 'gift-number', i + 1);

        gift.addEventListener('click', () => {
            if (phase !== 'ready') return;

            const first = !opened.has(i);

            opened.add(i);

            gift.classList.add('opened');

            detail.replaceChildren();

            add(detail, 'span', 'gift-icon', item.icon || '♥');
            add(detail, 'h3', '', item.title);
            add(detail, 'p', '', item.body);

            detail.classList.remove('memory-pop');
            void detail.offsetWidth;
            detail.classList.add('memory-pop');

            counter.textContent =
                `${opened.size} of ${items.length} opened`;

            soundCue(0, 'reveal');

            if (first) celebrate(scene);

            if (opened.size === items.length) {
                counter.textContent =
                    'All yours. With love, always.';
            }
        });
    });

    body(slide, data);
}

// Sound effects

async function enableSound() {
    try {
        const Context =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!Context) return false;

        if (
            !audioContext ||
            audioContext.state === 'closed'
        ) {
            audioContext = new Context();

            masterGain = audioContext.createGain();
            masterGain.gain.value = 0.16;

            masterGain.connect(audioContext.destination);
        }

        if (audioContext.state !== 'running') {
            await Promise.race([
                audioContext.resume(),
                new Promise(resolve => {
                    setTimeout(resolve, 700);
                })
            ]);
        }

        soundEnabled =
            audioContext.state === 'running';

        masterGain.gain.setTargetAtTime(
            soundEnabled ? 0.16 : 0,
            audioContext.currentTime,
            0.025
        );

        return soundEnabled;

    } catch {
        soundEnabled = false;
        return false;
    }
}

function muteSound() {
    soundEnabled = false;

    if (audioContext && masterGain) {
        masterGain.gain.setTargetAtTime(
            0,
            audioContext.currentTime,
            0.025
        );
    }
}

function tone(
    at,
    from,
    to,
    duration,
    volume,
    waveform = 'sine'
) {
    if (
        !soundEnabled ||
        !audioContext ||
        audioContext.state !== 'running'
    ) {
        return;
    }

    try {
        const oscillator =
            audioContext.createOscillator();

        const envelope =
            audioContext.createGain();

        oscillator.type = waveform;

        oscillator.frequency.setValueAtTime(
            from,
            at
        );

        oscillator.frequency.exponentialRampToValueAtTime(
            to,
            at + duration
        );

        envelope.gain.setValueAtTime(
            0.0001,
            at
        );

        envelope.gain.exponentialRampToValueAtTime(
            volume,
            at + 0.013
        );

        envelope.gain.exponentialRampToValueAtTime(
            0.0001,
            at + duration
        );

        oscillator.connect(envelope);
        envelope.connect(masterGain);

        oscillator.start(at);
        oscillator.stop(at + duration + 0.02);

        oscillator.onended = () => {
            oscillator.disconnect();
            envelope.disconnect();
        };

    } catch {
        // Sound should never interrupt the recap.
    }
}

function soundCue(
    delay = 0,
    kind = 'tick',
    piece = 0
) {
    if (
        !soundEnabled ||
        !audioContext ||
        audioContext.state !== 'running'
    ) {
        return;
    }

    const at =
        audioContext.currentTime +
        Math.max(0, delay) / 1000 +
        0.025;

    if (kind === 'hero') {
        tone(at, 150, 73, 0.20, 0.32, 'sine');

        tone(
            at + 0.045,
            740,
            510,
            0.19,
            0.14,
            'triangle'
        );

    } else if (kind === 'reveal') {
        tone(at, 460, 670, 0.16, 0.17, 'sine');

        tone(
            at + 0.09,
            770,
            1050,
            0.23,
            0.13,
            'sine'
        );

    } else if (kind === 'complete') {
        tone(at, 620, 870, 0.17, 0.13, 'sine');

    } else {
        const pitch = 420 + (piece % 5) * 45;

        tone(
            at,
            pitch,
            pitch * 0.72,
            0.105,
            0.11,
            'triangle'
        );
    }
}

function updateSoundButton() {
    if (!soundToggle) return;

    soundToggle.innerHTML = soundEnabled
        ? `
            <svg viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="1.8"
                stroke-linecap="round" stroke-linejoin="round"
                aria-hidden="true" focusable="false">
                <path d="M11 5L6 9H3v6h3l5 4V5z"/>
                <path d="M15 9a4 4 0 010 6"/>
                <path d="M18 6a8 8 0 010 12"/>
            </svg>
        `
        : `
            <svg viewBox="0 0 24 24" fill="none"
                stroke="currentColor" stroke-width="1.8"
                stroke-linecap="round" stroke-linejoin="round"
                aria-hidden="true" focusable="false">
                <path d="M11 5L6 9H3v6h3l5 4V5z"/>
                <path d="M16 9l6 6M22 9l-6 6"/>
            </svg>
        `;

    soundToggle.setAttribute(
        'aria-pressed',
        String(soundEnabled)
    );

    soundToggle.setAttribute(
        'aria-label',
        soundEnabled
            ? 'Mute sound effects'
            : 'Enable sound effects'
    );
}

function createSoundControls() {
    const row = document.querySelector('.header-row');
    const year = document.querySelector('#year');

    soundToggle = el(
        'button',
        'sound-toggle',
        'Sound off'
    );

    soundToggle.type = 'button';

    row.insertBefore(soundToggle, year);

    updateSoundButton();

    soundToggle.addEventListener('click', async () => {
        if (soundEnabled) {
            muteSound();
        } else {
            await enableSound();
        }

        updateSoundButton();

        if (soundEnabled) {
            soundCue(0, 'complete');
        }
    });
}

// Animation timing
// Read the speed directly from style.css.

const STORY_SPEED = Math.max(
    1,
    Number.parseFloat(
        getComputedStyle(document.documentElement)
            .getPropertyValue('--story-speed')
    ) || 1
);

const COVER_DELAYS = [
    70,
    250,
    470,
    790,
    1110,
    1360
].map(delay => delay * STORY_SPEED);

const STEP_DELAY = 145 * STORY_SPEED;
const MAX_STEP = 10;
const PIECE_DURATION = 560 * STORY_SPEED;

function getIntroPieces(slide) {
    const selector = [
        '.eyebrow',
        '.cover-mark',
        '.cover-title-line',
        'h1:not(.cover-title)',
        'h2',
        '.subtitle',
        '.names',
        '.number-value',
        '.unit',
        '.photo-frame',
        '.stat',
        '.memory',
        '.reveal-button',
        '.award',
        '.body',
        '.signature',
        '.restart',
        '.constellation-scene',
        '.scratch-scene',
        '.rewind-scene',
        '.special-scene',
    ].join(', ');

    let pieces = [
        ...slide.querySelectorAll(selector)
    ];

    if (slide.dataset.theme === 'stats') {
        const cards = [
            ...slide.querySelectorAll('.stat')
        ];

        if (cards.length === 4) {
            const first = pieces.indexOf(cards[0]);

            pieces = pieces.filter(piece => {
                return !cards.includes(piece);
            });

            pieces.splice(
                first,
                0,
                cards[1],
                cards[0],
                cards[2],
                cards[3]
            );
        }
    }

    pieces.forEach((piece, i) => {
        for (
            let step = 0;
            step <= MAX_STEP;
            step++
        ) {
            piece.classList.remove(
                'story-step-' + step
            );
        }

        piece.classList.add(
            'story-piece',
            'story-step-' + Math.min(i, MAX_STEP)
        );
    });

    return pieces;
}

function delayFor(slide, i) {
    if (slide.dataset.theme === 'cover') {
        return COVER_DELAYS[
            Math.min(i, COVER_DELAYS.length - 1)
        ];
    }

    return (90 * STORY_SPEED) +
        Math.min(i, MAX_STEP) * STEP_DELAY;
}

// Animated number counters

function animateNumber(node, delay, run) {
    if (!node || reduceMotion.matches) return;

    const original =
        node.dataset.originalValue ||
        node.textContent;

    if (!/^\d[\d,]*$/.test(original)) return;

    const target = Number(
        original.replace(/,/g, '')
    );

    if (
        !Number.isSafeInteger(target) ||
        target <= 0
    ) {
        return;
    }

    node.dataset.originalValue = original;
    node.textContent = '0';

    setTimeout(() => {
        if (run !== sequence) return;

        const started = performance.now();
        const length = 530 * STORY_SPEED;

        function frame(now) {
            if (run !== sequence) return;

            const fraction = Math.min(
                1,
                (now - started) / length
            );

            const eased =
                1 - Math.pow(1 - fraction, 3);

            node.textContent = fraction === 1
                ? original
                : Math.floor(
                    target * eased
                ).toLocaleString('en-GB');

            if (fraction < 1) {
                requestAnimationFrame(frame);
            }
        }

        requestAnimationFrame(frame);

    }, delay);
}

// Navigation and scroll locking

function updateControls() {
    const blocked = phase !== 'ready';

    prev.disabled =
        blocked || index <= 0;

    next.disabled =
        blocked || index >= sections.length - 1;

    progress.querySelectorAll('button')
        .forEach(button => {
            button.disabled = blocked;
        });

    sections.forEach((section, i) => {
        section.querySelectorAll('button')
            .forEach(button => {
                button.disabled =
                    blocked || i !== index;
            });
    });

    stage.setAttribute(
        'aria-busy',
        phase === 'entering' ? 'true' : 'false'
    );

    stage.tabIndex = phase === 'waiting'
        ? -1
        : 0;

    if (soundToggle) {
        soundToggle.disabled =
            phase === 'waiting';
    }

    if (phase === 'waiting') {
        gesture.textContent =
            'Ready when you are';

    } else if (phase === 'entering') {
        gesture.textContent =
            'A little surprise is unfolding…';

    } else if (phase === 'moving') {
        gesture.textContent =
            'Turning the page…';

    } else if (index === 0) {
        gesture.textContent =
            'Scroll down when you’re ready';

    } else if (index === sections.length - 1) {
        gesture.textContent =
            'Every memory, a little closer.';

    } else {
        gesture.textContent =
            `${index + 1} of ${sections.length} · Scroll to continue`;
    }
}

function setPhase(value) {
    phase = value;

    if (
        !LOCK_DURING_ANIMATIONS &&
        phase === 'entering'
    ) {
        phase = 'ready';
    }

    experience.dataset.phase = phase;

    stage.classList.toggle(
        'is-locked',
        phase === 'entering' ||
        phase === 'waiting'
    );

    updateControls();
}

function updateActive(target) {
    if (!sections[target]) return;

    index = target;

    experience.dataset.theme =
        sections[index].dataset.theme;

    sections.forEach((section, i) => {
        section.classList.toggle(
            'is-active',
            i === index
        );
    });

    progress.querySelectorAll('button')
        .forEach((button, i) => {
            button.className = i === index
                ? 'current'
                : i < index
                    ? 'done'
                    : '';

            if (i === index) {
                button.setAttribute(
                    'aria-current',
                    'step'
                );
            } else {
                button.removeAttribute(
                    'aria-current'
                );
            }
        });

    updateControls();
}

function pageTop(target) {
    return (
        sections[target].getBoundingClientRect().top -
        stage.getBoundingClientRect().top +
        stage.scrollTop
    );
}

function playPage(target) {
    if (!sections[target]) return;

    clearTimeout(moveTimer);
    clearTimeout(unlockTimer);

    moveTarget = null;

    const run = ++sequence;
    const slide = sections[target];

    sections.forEach(section => {
        section.classList.remove(
            'story-playing',
            'story-complete'
        );

        section.querySelectorAll(
            '[data-original-value]'
        ).forEach(node => {
            node.textContent =
                node.dataset.originalValue;
        });
    });

    const pieces = getIntroPieces(slide);

    updateActive(target);
    setPhase('entering');

    stage.scrollTo({
        top: pageTop(target),
        behavior: 'auto'
    });

    slide.classList.add('in-view');

    void slide.offsetWidth;

    slide.classList.add('story-playing');

    if (reduceMotion.matches) {
        slide.classList.add('story-complete');

        setPhase('ready');
        soundCue(0, 'complete');

        return;
    }

    pieces.forEach((piece, i) => {
        const delay = delayFor(slide, i);

        const hero = piece.matches(
            '.cover-title-line, .number-value, .photo-frame, .stat, .award'
        );

        if (i <= MAX_STEP) {
            soundCue(
                delay,
                hero ? 'hero' : 'tick',
                i
            );
        }

        const number = piece.matches('.number-value')
            ? piece
            : piece.querySelector('.stat-value');

        if (number) {
            animateNumber(number, delay, run);
        }
    });

    const duration = pieces.length
        ? delayFor(slide, pieces.length - 1) +
            PIECE_DURATION + 100
        : PIECE_DURATION;

    soundCue(duration - 140, 'complete');

    unlockTimer = setTimeout(() => {
        if (run !== sequence) return;

        slide.querySelectorAll(
            '[data-original-value]'
        ).forEach(node => {
            node.textContent =
                node.dataset.originalValue;
        });

        slide.classList.add('story-complete');

        setPhase('ready');

    }, duration);
}

function navigate(target) {
    if (
        phase !== 'ready' ||
        !sections[target] ||
        target === index
    ) {
        return;
    }

    moveTarget = target;

    setPhase('moving');
    updateActive(target);

    const top = pageTop(target);

    stage.scrollTo({
        top,
        behavior: reduceMotion.matches
            ? 'auto'
            : 'smooth'
    });

    clearTimeout(moveTimer);

    moveTimer = setTimeout(() => {
        if (
            phase === 'moving' &&
            moveTarget === target
        ) {
            playPage(target);
        }
    }, 680);

    scheduleUpdate();
}

function updateFromScroll() {
    scrollFrame = null;

    if (!sections.length) return;

    const bounds = stage.getBoundingClientRect();
    const viewport = stage.clientHeight;

    if (viewport <= 0) return;

    const centre = bounds.top + viewport / 2;

    let closest = 0;
    let bestDistance = Infinity;

    sections.forEach((section, i) => {
        const rect = section.getBoundingClientRect();

        const visible =
            rect.bottom > bounds.top + 1 &&
            rect.top < bounds.bottom - 1;

        section.classList.toggle(
            'in-view',
            visible
        );

        const distance = centre < rect.top
            ? rect.top - centre
            : centre > rect.bottom
                ? centre - rect.bottom
                : 0;

        if (distance < bestDistance) {
            bestDistance = distance;
            closest = i;
        }
    });

    if (
        phase === 'moving' &&
        moveTarget !== null
    ) {
        const delta = Math.abs(
            sections[moveTarget].getBoundingClientRect().top -
            bounds.top
        );

        if (delta < 4) {
            playPage(moveTarget);
        }

        return;
    }

    if (
        phase !== 'ready' ||
        closest === index
    ) {
        return;
    }

    const target = Math.max(
        0,
        Math.min(
            sections.length - 1,
            index + Math.sign(closest - index)
        )
    );

    navigate(target);
}

function scheduleUpdate() {
    if (scrollFrame === null) {
        scrollFrame = requestAnimationFrame(
            updateFromScroll
        );
    }
}

function renderSlides() {
    index = -1;

    const fragment =
        document.createDocumentFragment();

    sections = recap.slides.map((data, i) => {
        const section = makeSlide(data, i);

        getIntroPieces(section);

        fragment.append(section);

        return section;
    });

    stage.replaceChildren(fragment);

    updateActive(0);
    scheduleUpdate();
}

// Start screen

function makeStartScreen() {
    startOverlay = add(
        experience,
        'div',
        'start-overlay'
    );

    startOverlay.setAttribute('role', 'dialog');
    startOverlay.setAttribute('aria-modal', 'true');
    startOverlay.setAttribute(
        'aria-labelledby',
        'start-title'
    );

    const inner = add(
        startOverlay,
        'div',
        'start-inner'
    );

    add(
        inner,
        'div',
        'start-emblem',
        '&'
    ).setAttribute('aria-hidden', 'true');

    add(
        inner,
        'p',
        'start-dedication',
        recap.names || 'Our year'
    );

    const title = add(
        inner,
        'h1',
        'start-title',
        'Ready to relive ' + recap.year + '?'
    );

    title.id = 'start-title';

    const start = add(
        inner,
        'button',
        'start-primary',
        'Begin with sound'
    );

    start.type = 'button';

    const muted = add(
        inner,
        'button',
        'start-muted',
        'Continue muted'
    );

    muted.type = 'button';

    let starting = false;

    async function begin(withSound) {
        if (starting) return;

        starting = true;

        start.disabled = true;
        muted.disabled = true;

        if (withSound) {
            await enableSound();
        } else {
            muteSound();
        }

        updateSoundButton();

        startOverlay.remove();
        startOverlay = null;

        playPage(0);

        stage.focus({
            preventScroll: true
        });
    }

    startOverlay.addEventListener('keydown', event => {
        if (event.key !== 'Tab') return;

        event.preventDefault();

        if (event.shiftKey) {
            (
                document.activeElement === start
                    ? muted
                    : start
            ).focus();
        } else {
            (
                document.activeElement === muted
                    ? start
                    : muted
            ).focus();
        }
    });

    start.addEventListener('click', () => {
        begin(true);
    });

    muted.addEventListener('click', () => {
        begin(false);
    });

    start.focus({
        preventScroll: true
    });
}

// Navigation controls

prev.textContent = '↑';
prev.setAttribute('aria-label', 'Previous page');

next.textContent = '↓';
next.setAttribute('aria-label', 'Next page');

stage.tabIndex = 0;

stage.setAttribute(
    'aria-label',
    'Scroll up or down through your year'
);

stage.removeAttribute('aria-live');

gesture.setAttribute('aria-live', 'polite');

prev.addEventListener('click', () => {
    navigate(index - 1);
});

next.addEventListener('click', () => {
    navigate(index + 1);
});

stage.addEventListener(
    'scroll',
    scheduleUpdate,
    { passive: true }
);

window.addEventListener(
    'resize',
    scheduleUpdate,
    { passive: true }
);

// Prevent scrolling during animations.

stage.addEventListener(
    'wheel',
    event => {
        if (
            phase !== 'ready' &&
            event.cancelable
        ) {
            event.preventDefault();
        }
    },
    { passive: false }
);

stage.addEventListener(
    'touchmove',
    event => {
        if (
            phase !== 'ready' &&
            event.cancelable
        ) {
            event.preventDefault();
        }
    },
    { passive: false }
);

// Keyboard navigation

document.addEventListener('keydown', event => {
    if (
        !sections.length ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey
    ) {
        return;
    }

    if (
        event.target instanceof HTMLElement &&
        event.target.matches(
            'input, textarea, select, [contenteditable]'
        )
    ) {
        return;
    }

    const scrollKeys = [
        'ArrowUp',
        'ArrowDown',
        'PageUp',
        'PageDown',
        'Home',
        'End',
        ' '
    ];

    if (phase !== 'ready') {
        if (
            scrollKeys.includes(event.key) &&
            !event.target.closest('button')
        ) {
            event.preventDefault();
        }

        return;
    }

    if (
        event.key === 'Home' ||
        event.key === 'End'
    ) {
        event.preventDefault();

        navigate(
            event.key === 'Home'
                ? 0
                : sections.length - 1
        );

    } else if (
        [
            'ArrowUp',
            'ArrowDown',
            'PageUp',
            'PageDown'
        ].includes(event.key) &&
        !stage.contains(document.activeElement) &&
        document.activeElement !== stage
    ) {
        stage.focus({
            preventScroll: true
        });
    }
});

// Initialise the recap.

async function init() {
    try {
        const response = await fetch('./recap.json', {
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new Error('Unable to load recap.');
        }

        recap = await response.json();

        if (
            !Array.isArray(recap.slides) ||
            recap.slides.length === 0
        ) {
            throw new Error('No recap slides found.');
        }

        document.querySelector('#year').textContent =
            recap.year;

        createSoundControls();

        progress.replaceChildren();

        recap.slides.forEach((slide, i) => {
            const button = add(progress, 'button', '');

            button.type = 'button';

            button.setAttribute(
                'aria-label',
                `Go to page ${i + 1}`
            );

            button.addEventListener('click', () => {
                navigate(i);
            });
        });

        renderSlides();

        setPhase('waiting');

        stage.scrollTo({
            top: 0,
            behavior: 'auto'
        });

        makeStartScreen();

    } catch (error) {
        stage.replaceChildren(
            el(
                'p',
                'error',
                'Please check the recap configuration and reload.'
            )
        );
    }
}

init();