
// ========================================
// 1. ELEMENTOS HTML
// ========================================

const playerLights = document.querySelectorAll("#playerLights .light");
const targetLights = document.querySelectorAll("#targetLights .light");

const leftButton = document.querySelector("#leftButton");
const rightButton = document.querySelector("#rightButton");

const scoreDisplay = document.querySelector("#score");
const livesDisplay = document.querySelector("#lives");
const levelDisplay = document.querySelector("#level");
const phaseHitsDisplay = document.querySelector("#phaseHits");
const recordDisplay = document.querySelector("#record");

const timerBar = document.querySelector("#timerBar");
const gameContainer = document.querySelector(".game-container");
const message = document.querySelector("#message");

const startButton = document.querySelector("#startButton");
const pauseButton = document.querySelector("#pauseButton");

const gameOverlay = document.querySelector("#gameOverlay");
const overlayTitle = document.querySelector("#overlayTitle");
const overlayText = document.querySelector("#overlayText");
const overlayButton = document.querySelector("#overlayButton");


// ========================================
// 2. ESTADO DO JOGO
// ========================================

let playerPosition = 2;
let targetPosition = 0;

let score = 0;
let lives = 3;
let level = 1;
let phaseHits = 0;

let record = Number(localStorage.getItem("reflexoRecord")) || 0;

let gameActive = false;
let gamePaused = false;
let roundResolved = false;

let roundTimer = null;
let nextRoundTimer = null;

let timeRemaining = 0;

let audioContext = null;

let overlayMode = "start";


// ========================================
// 3. CONFIGURAÇÕES DO JOGO
// ========================================

const GAME_CONFIG = {

    totalPositions: 5,

    initialLives: 3,

    pointsPerHit: 10,

    initialTime: 4000,

    minimumTime: 1000,

    timeReductionPerLevel: 500,

    phaseRequirements: [10, 10, 12, 12, 15],

    timerUpdateInterval: 50

};


// ========================================
// 4. CONFIGURAÇÃO DAS FASES
// ========================================

function getRequiredHits() {

    return GAME_CONFIG.phaseRequirements[level - 1] || 15;

}

function getRoundTime() {

    return Math.max(
        GAME_CONFIG.minimumTime,
        GAME_CONFIG.initialTime -
        (level - 1) * GAME_CONFIG.timeReductionPerLevel
    );

}


// ========================================
// 5. ATUALIZAÇÃO DA INTERFACE
// ========================================

function updateInterface() {

    scoreDisplay.textContent = score;
    livesDisplay.textContent = lives;
    levelDisplay.textContent = level;
    phaseHitsDisplay.textContent =
        `${phaseHits}/${getRequiredHits()}`;

    recordDisplay.textContent = record;

}


// ========================================
// 6. CONTROLE DAS LUZES
// ========================================

function updatePlayerPosition() {

    playerLights.forEach((light, index) => {

        light.classList.toggle(
            "active",
            index === playerPosition
        );

    });

}

function updateTargetPosition() {

    targetLights.forEach((light, index) => {

        light.classList.toggle(
            "active",
            index === targetPosition
        );

    });

}

function generateTarget() {

    targetPosition = Math.floor(Math.random() * 5);

    // Evita que o jogador já comece acertando
    if (targetPosition === playerPosition) {

        playerPosition = targetPosition === 4 ? 0 : 4;

    }

    updateTargetPosition();
    updatePlayerPosition();

}


// ========================================
// 7. SISTEMA DE ÁUDIO
// ========================================

function initializeAudio() {

    if (!audioContext) {

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (AudioContextClass) {
            audioContext = new AudioContextClass();
        }

    }

    if (audioContext && audioContext.state === "suspended") {
        audioContext.resume();
    }

}

function playTone(frequency, duration, type = "sine") {

    if (!audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.frequency.value = frequency;
    oscillator.type = type;

    gain.gain.setValueAtTime(0.2, audioContext.currentTime);

    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);

}

function playPointSound() {

    playTone(880, 0.2);

}

function playErrorSound() {

    playTone(220, 0.35, "sawtooth");

}

function playLevelSound() {

    playTone(660, 0.2);

    setTimeout(() => {
        playTone(990, 0.3);
    }, 180);

}


// ========================================
// 8. EFEITOS VISUAIS
// ========================================

function showEffect(type) {

    gameContainer.classList.remove("success", "error");

    void gameContainer.offsetWidth;

    gameContainer.classList.add(type);

    setTimeout(() => {

        gameContainer.classList.remove(type);

    }, 300);

}


// ========================================
// 9. CRONÔMETRO
// ========================================

function updateTimerBar() {

    const percentage =
        (timeRemaining / getRoundTime()) * 100;

    timerBar.style.width = percentage + "%";

    timerBar.className = "";

    if (percentage <= 50) {
        timerBar.classList.add("warning");
    }

    if (percentage <= 25) {
        timerBar.classList.add("danger");
    }

}

function startCountdown() {

    clearInterval(roundTimer);

    roundTimer = setInterval(() => {

        if (!gameActive || gamePaused || roundResolved) {
            return;
        }

        timeRemaining -= 50;

        updateTimerBar();

        if (timeRemaining <= 0) {

            clearInterval(roundTimer);

            handleTimeout();

        }

    }, GAME_CONFIG.timerUpdateInterval);

}


// ========================================
// 10. MOVIMENTAÇÃO DO JOGADOR
// ========================================

function handlePlayerInput(direction) {

    movePlayer(direction);

}

function movePlayer(direction) {

    if (!gameActive || gamePaused || roundResolved) return;

    if (direction === "left" && playerPosition > 0) {

        playerPosition--;

    }

    if (direction === "right" && playerPosition < 4) {

        playerPosition++;

    }

    updatePlayerPosition();

    checkAnswer();

}


// ========================================
// 11. VERIFICAÇÃO DE ACERTO
// ========================================

function checkAnswer() {

    if (!gameActive || gamePaused || roundResolved) return;

    if (playerPosition === targetPosition) {

        roundResolved = true;

        clearInterval(roundTimer);

        score += GAME_CONFIG.pointsPerHit;
        phaseHits++;

        showEffect("success");
        playPointSound();

        // Atualiza recorde
        if (score > record) {

            record = score;

            localStorage.setItem("reflexoRecord", record);

        }

        // Verifica mudança de fase
        if (phaseHits >= getRequiredHits()) {

            level++;
            phaseHits = 0;

            message.textContent =
                `NOVA FASE! Agora é a fase ${level}!`;

            playLevelSound();

        } else {

            message.textContent = "ACERTOU! +10 pontos";

        }

        updateInterface();

        pauseButton.disabled = true;

        nextRoundTimer = setTimeout(startRound, 700);

    }

}


// ========================================
// 12. TEMPO ESGOTADO
// ========================================

function handleTimeout() {

    if (!gameActive || gamePaused || roundResolved) return;

    roundResolved = true;

    lives--;

    showEffect("error");
    playErrorSound();

    updateInterface();

    if (lives <= 0) {

        endGame();

    } else {

        message.textContent = "TEMPO ESGOTADO!";

        pauseButton.disabled = true;

        nextRoundTimer = setTimeout(startRound, 800);

    }

}


// ========================================
// 13. INICIAR RODADA
// ========================================

function startRound() {

    if (!gameActive || gamePaused) return;

    clearInterval(roundTimer);
    clearTimeout(nextRoundTimer);

    roundResolved = false;

    playerPosition = 2;

    generateTarget();

    timeRemaining = getRoundTime();

    updateTimerBar();

    message.textContent = "Encontre a posição correta!";

    pauseButton.disabled = false;

    startCountdown();

}


// ========================================
// 14. TELAS DO JOGO
// ========================================

function showOverlay(mode, title, description, buttonText) {

    overlayMode = mode;

    overlayTitle.textContent = title;
    overlayText.textContent = description;
    overlayButton.textContent = buttonText;

    gameOverlay.classList.remove("hidden");

}

function hideOverlay() {

    gameOverlay.classList.add("hidden");

}


// ========================================
// 15. INICIAR PARTIDA
// ========================================

function startGame() {

    clearInterval(roundTimer);
    clearTimeout(nextRoundTimer);

    initializeAudio();

    score = 0;
    lives = GAME_CONFIG.initialLives;
    level = 1;
    phaseHits = 0;

    gameActive = true;
    gamePaused = false;
    roundResolved = false;

    timeRemaining = 0;

    updateInterface();

    startButton.disabled = true;
    pauseButton.disabled = false;

    startButton.textContent = "PARTIDA EM ANDAMENTO";

    hideOverlay();

    startRound();

}


// ========================================
// 16. PAUSAR E RETOMAR
// ========================================

function pauseGame() {

    if (!gameActive || gamePaused || roundResolved) return;

    gamePaused = true;

    clearInterval(roundTimer);

    pauseButton.textContent = "CONTINUAR";

    message.textContent = "PARTIDA PAUSADA";

    showOverlay(
        "pause",
        "JOGO PAUSADO",
        "Seu progresso está salvo nesta partida. Continue quando estiver pronto.",
        "CONTINUAR"
    );

}

function resumeGame() {

    gamePaused = false;

    hideOverlay();

    pauseButton.textContent = "PAUSAR";

    message.textContent = "Encontre a posição correta!";

    startCountdown();

}


// ========================================
// 17. GAME OVER
// ========================================

function endGame() {

    gameActive = false;
    gamePaused = false;
    roundResolved = true;

    clearInterval(roundTimer);
    clearTimeout(nextRoundTimer);

    updateInterface();

    message.textContent = "FIM DE JOGO!";

    startButton.disabled = false;
    startButton.textContent = "NOVA PARTIDA";

    pauseButton.disabled = true;

    showOverlay(
        "gameover",
        "GAME OVER!",
        `Você fez ${score} pontos e chegou à fase ${level}. Seu recorde é ${record} pontos.`,
        "JOGAR NOVAMENTE"
    );

}


// ========================================
// 18. EVENTOS DOS BOTÕES
// ========================================

leftButton.addEventListener("click", () => {
    handlePlayerInput("left");
});

rightButton.addEventListener("click", () => {
    handlePlayerInput("right");
});

startButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", () => {

    if (gamePaused) {
        resumeGame();
    } else {
        pauseGame();
    }

});

overlayButton.addEventListener("click", () => {

    if (overlayMode === "start" || overlayMode === "gameover") {

        startGame();

    } else if (overlayMode === "pause") {

        resumeGame();

    }

});


// ========================================
// 19. CONTROLES DO TECLADO
// ========================================

document.addEventListener("keydown", (event) => {

    if (event.key === "ArrowLeft") {

        event.preventDefault();

        handlePlayerInput("left");

    }

    if (event.key === "ArrowRight") {

        event.preventDefault();

        handlePlayerInput("right");

    }

    if (event.key === "Escape") {

        if (gamePaused) {

            resumeGame();

        } else {

            pauseGame();

        }

    }

});


// ========================================
// 20. ESTADO INICIAL
// ========================================

updateInterface();

pauseButton.disabled = true;

timerBar.style.width = "100%";

showOverlay(
    "start",
    "REFLEXO DUPLO",
    "Use as setas do teclado ou os botões para alcançar a luz indicadora. Você terá quatro segundos para começar!",
    "COMEÇAR"
);
