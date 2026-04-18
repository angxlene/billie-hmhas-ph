const video = document.getElementById('video');
const canvas = document.getElementById('result-canvas');
const ctx = canvas.getContext('2d');
const frameImage = document.getElementById('frame');
const startBtn = document.getElementById('start-btn');
const downloadBtn = document.getElementById('download-btn');
const countdownDisplay = document.getElementById('countdown-display');
const posePrompt = document.getElementById('pose-prompt');
const flash = document.getElementById('flash');
const snapTemp = document.getElementById('snap-temp');
const videoWrapper = document.getElementById('video-wrapper');

// Sticker Elements
const stickerContainer = document.getElementById('sticker-container');
const trayStickers = document.querySelectorAll('.tray-sticker');

// Printing Elements
const printingOverlay = document.getElementById('printing-overlay');
const printingText = document.getElementById('printing-text');
const progressFill = document.getElementById('progress-fill');

// Modal Elements
const modal = document.getElementById("preview-modal");
const modalImg = document.getElementById("modal-image");
const closeModal = document.querySelector(".close-modal");

// Music Setup
const bgm = document.getElementById('bgm');
const musicBtn = document.getElementById('music-btn');
let isMusicPlaying = false;

function toggleMusic() {
    if (isMusicPlaying) {
        bgm.pause();
        musicBtn.innerText = "🎵 Play Music";
    } else {
        bgm.play().catch(e => console.log("Audio play blocked:", e));
        musicBtn.innerText = "⏸️ Pause Music";
    }
    isMusicPlaying = !isMusicPlaying;
}

musicBtn.addEventListener('click', toggleMusic);
document.body.addEventListener('pointerdown', () => {
    if (!isMusicPlaying && bgm.paused) {
        bgm.play().catch(e => console.log("Autoplay blocked:", e));
        musicBtn.innerText = "⏸️ Pause Music";
        isMusicPlaying = true;
    }
}, { once: true });

// Photobooth Configuration
const photoWidth = 920;  
const photoHeight = 473; 
const photoX = 80;       
const positions = [290, 773, 1256];
const poseMessages = ["Pose 1: Hit me hard! 💙", "Pose 2: And soft... 🌊", "Pose 3: You're the greatest! ⭐"];
const countdownStages = ["1", "2", "3"]; 
let photoCounter = 1; 

// Sticker State Management
let basePhotoStrip = new Image(); // Stores the pristine photo output
let stickersOnCanvas = []; // Array to track placed stickers
let draggingSticker = null;
let isDragging = false;
let dragOffX = 0, dragOffY = 0;
let pointerDownTime = 0;

function getFilename() {
    const formattedNumber = String(photoCounter).padStart(3, '0');
    return `HMHAS-Photostrip-${formattedNumber}.png`;
}

function drawVideoCover(context, videoElement, x, y, w, h) {
    const videoRatio = videoElement.videoWidth / videoElement.videoHeight;
    const targetRatio = w / h;
    let sWidth = videoElement.videoWidth;
    let sHeight = videoElement.videoHeight;
    let sx = 0, sy = 0;

    if (videoRatio > targetRatio) {
        sWidth = sHeight * targetRatio;
        sx = (videoElement.videoWidth - sWidth) / 2;
    } else {
        sHeight = sWidth / targetRatio;
        sy = (videoElement.videoHeight - sHeight) / 2;
    }
    context.drawImage(videoElement, sx, sy, sWidth, sHeight, x, y, w, h);
}

async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { facingMode: "user" },
            audio: false 
        });
        video.srcObject = stream;
        video.onloadedmetadata = () => video.play();
    } catch (err) {
        console.error("Camera error:", err);
        alert("Camera not detected or permission denied.");
    }
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function runCountdown() {
    for (let i = 3; i > 0; i--) {
        countdownDisplay.innerText = countdownStages[i-1];
        countdownDisplay.classList.remove('soft-pop-anim');
        void countdownDisplay.offsetWidth; 
        countdownDisplay.classList.add('soft-pop-anim');
        await sleep(1000);
    }
    countdownDisplay.innerText = "";
}

startBtn.addEventListener('click', async () => {
    // Reset States
    startBtn.disabled = true;
    downloadBtn.style.display = 'none';
    stickerContainer.style.display = 'none';
    canvas.classList.remove('sticker-mode');
    stickersOnCanvas = [];
    
    posePrompt.style.opacity = 1;
    videoWrapper.classList.remove('idle-border');

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frameImage, 0, 0, canvas.width, canvas.height);

    for (let i = 0; i < 3; i++) {
        posePrompt.innerText = poseMessages[i];
        await runCountdown();
        const yPos = positions[i];
        
        ctx.save();
        ctx.translate(photoX + photoWidth, yPos);
        ctx.scale(-1, 1); 
        drawVideoCover(ctx, video, 0, 0, photoWidth, photoHeight); 
        ctx.restore();
        
        ctx.drawImage(frameImage, 0, 0, canvas.width, canvas.height);

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = photoWidth; 
        tempCanvas.height = photoHeight;
        const tCtx = tempCanvas.getContext('2d');
        tCtx.translate(photoWidth, 0); 
        tCtx.scale(-1, 1);
        drawVideoCover(tCtx, video, 0, 0, photoWidth, photoHeight); 
        
        snapTemp.src = tempCanvas.toDataURL();
        snapTemp.style.display = 'block';
        
        flash.classList.remove('flash-fade');
        flash.classList.add('flash-active');
        setTimeout(() => {
            flash.classList.remove('flash-active');
            flash.classList.add('flash-fade');
        }, 50);

        snapTemp.classList.remove('snap-anim');
        void snapTemp.offsetWidth;
        snapTemp.classList.add('snap-anim');

        await sleep(800); 
        snapTemp.style.display = 'none'; 
    }

    posePrompt.innerText = "All done! Looking great! 📸";
    
    if (typeof confetti === "function") {
        confetti({
            particleCount: 150, spread: 90, origin: { y: 0.6 },
            shapes: ['square', 'circle'],
            colors: ['#021a3a', '#1fa2ff', '#ffffff', '#ff7300']
        });
    }

    setTimeout(() => { posePrompt.style.opacity = 0; }, 3000);
    await generateRoutine();

    startBtn.innerText = "RETAKE PHOTOS";
    startBtn.disabled = false;
    videoWrapper.classList.add('idle-border');
    downloadBtn.style.display = 'block'; 
});

async function generateRoutine() {
    startBtn.disabled = true;
    
    printingOverlay.style.display = 'flex';
    printingText.innerText = "Generating your photostrip...";
    progressFill.style.transition = 'none';
    progressFill.style.width = '0%';
    
    setTimeout(() => {
        progressFill.style.transition = 'width 2s linear';
        progressFill.style.width = '100%';
    }, 50);

    await sleep(2000);

    // Save pristine state for sticker rendering
    basePhotoStrip.src = canvas.toDataURL('image/png');
    
    printingText.innerText = `Ready! 🎉`;
    await sleep(1000);
    
    printingOverlay.style.display = 'none';
    
    // Enable sticker UI
    stickerContainer.style.display = 'flex';
    canvas.classList.add('sticker-mode');
}

// STICKER SYSTEM LOGIC
function renderCanvasWithStickers() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (basePhotoStrip.src) {
        ctx.drawImage(basePhotoStrip, 0, 0, canvas.width, canvas.height);
    }
    stickersOnCanvas.forEach(s => {
        ctx.drawImage(s.img, s.x, s.y, s.w, s.h);
    });
}

// Add Sticker from Tray
trayStickers.forEach(stickerEl => {
    stickerEl.addEventListener('click', () => {
        // Default spawn scale is roughly 15% of canvas width
        const stickerWidth = canvas.width * 0.15;
        const aspectRatio = stickerEl.naturalHeight / stickerEl.naturalWidth || 1;
        
        stickersOnCanvas.push({
            img: stickerEl,
            x: (canvas.width / 2) - (stickerWidth / 2),
            y: (canvas.height / 2) - ((stickerWidth * aspectRatio) / 2),
            w: stickerWidth,
            h: stickerWidth * aspectRatio
        });
        renderCanvasWithStickers();
    });
});

// Calculate true coordinate mapping for Pointer/Touch
function getPointerPos(canvas, evt) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: (evt.clientX - rect.left) * (canvas.width / rect.width),
        y: (evt.clientY - rect.top) * (canvas.height / rect.height)
    };
}

canvas.addEventListener('pointerdown', (e) => {
    if (startBtn.innerText !== "RETAKE PHOTOS") return;
    
    pointerDownTime = Date.now();
    const pos = getPointerPos(canvas, e);
    
    // Check collision top-to-bottom
    for (let i = stickersOnCanvas.length - 1; i >= 0; i--) {
        let s = stickersOnCanvas[i];
        if (pos.x >= s.x && pos.x <= s.x + s.w && pos.y >= s.y && pos.y <= s.y + s.h) {
            draggingSticker = s;
            isDragging = true;
            dragOffX = pos.x - s.x;
            dragOffY = pos.y - s.y;
            
            // Bring to front
            stickersOnCanvas.splice(i, 1);
            stickersOnCanvas.push(s);
            
            e.preventDefault(); // Lock scroll on mobile
            return;
        }
    }
});

canvas.addEventListener('pointermove', (e) => {
    if (!isDragging || !draggingSticker) return;
    e.preventDefault(); // Crucial for mobile dragging
    const pos = getPointerPos(canvas, e);
    draggingSticker.x = pos.x - dragOffX;
    draggingSticker.y = pos.y - dragOffY;
    renderCanvasWithStickers();
});

canvas.addEventListener('pointerup', (e) => {
    isDragging = false;
    draggingSticker = null;
    
    // Only open Modal if it was a quick click & NOT on a sticker
    if (Date.now() - pointerDownTime < 300 && startBtn.innerText === "RETAKE PHOTOS") {
        const pos = getPointerPos(canvas, e);
        const clickedOnSticker = stickersOnCanvas.some(s => 
            pos.x >= s.x && pos.x <= s.x + s.w && pos.y >= s.y && pos.y <= s.y + s.h
        );
        if(!clickedOnSticker) {
            modal.style.display = "flex";
            modalImg.src = canvas.toDataURL('image/png');
        }
    }
});

canvas.addEventListener('pointercancel', () => {
    isDragging = false;
    draggingSticker = null;
});

// Download Logic
function triggerStandardDownload(filename) {
    const imageURL = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = filename;
    link.href = imageURL;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

downloadBtn.addEventListener('click', () => triggerStandardDownload(getFilename()));

// Base Init
function drawInitialFrame() {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(frameImage, 0, 0, canvas.width, canvas.height);
}

if (frameImage.complete) { drawInitialFrame(); } else { frameImage.onload = drawInitialFrame; }
startCamera();

// Keyboard / Shortcuts (Desktop)
const fullscreenBtn = document.getElementById('fullscreen-btn');
document.addEventListener('keydown', (event) => {
    if (event.code === 'Space' && !startBtn.disabled) { event.preventDefault(); startBtn.click(); }
    if (event.code === 'KeyS' && downloadBtn.style.display !== 'none' && !downloadBtn.disabled) downloadBtn.click();
    if (event.code === 'KeyF') fullscreenBtn.click();
    if (event.code === 'Escape' && modal.style.display === "flex") modal.style.display = "none";
});

fullscreenBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch((err) => console.error(err));
    } else {
        document.exitFullscreen();
    }
});

document.body.addEventListener('dblclick', (e) => {
    if(e.target.tagName !== 'BUTTON' && !modal.contains(e.target) && e.target.tagName !== 'CANVAS') {
        fullscreenBtn.click();
    }
});

// Modal Close logic
closeModal.addEventListener("click", () => modal.style.display = "none");
modal.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });