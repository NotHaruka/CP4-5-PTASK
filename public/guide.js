(() => {
  // Each object supplies one guide card and one quiz question.
  const parts = [
    {
      label: "CPU", image: "cpu", name: "Central processing unit",
      description: "The CPU follows program instructions. In a game, it can calculate where a character moves when you press a key.",
      tip: "Check the motherboard’s CPU support list and required BIOS version before upgrading.",
      question: "Which part runs general program instructions and calculates game logic?"
    },
    {
      label: "GPU", image: "gpu", name: "Graphics processing unit",
      description: "The GPU draws the images you see on screen. It can work on many pixels at the same time.",
      tip: "Check the card’s length, power connectors and recommended power supply.",
      question: "Which part renders the lighting, textures and shadows in a 3D game?"
    },
    {
      label: "RAM", image: "ram", name: "Random access memory",
      description: "RAM holds the data your open apps need right now. Its contents disappear when the power turns off.",
      tip: "Check the memory type first. DDR4 and DDR5 sticks fit different slots.",
      question: "Which part temporarily holds data for your open apps and clears when power is lost?"
    },
    {
      label: "SSD", image: "nvme-ssd", name: "Solid-state drive",
      description: "An SSD stores your operating system, games and projects even when the PC is off. It has no moving parts.",
      tip: "For an M.2 SSD, check which drive lengths and connections your motherboard supports.",
      question: "Which part keeps your files after shutdown and has no spinning disks?"
    },
    {
      label: "Motherboard", image: "motherboard", name: "Motherboard",
      description: "The main circuit board connects the processor, memory, storage and other hardware so they can communicate.",
      tip: "Match the board size to the case and the socket to your processor.",
      question: "Which circuit board has the CPU socket and RAM slots?"
    },
    {
      label: "PSU", image: "power-supply", name: "Power supply unit",
      description: "The PSU converts power from the wall into the lower DC voltages your PC parts use.",
      tip: "Check the required wattage and connectors. Use only cables approved for your exact PSU.",
      question: "Which part converts AC power from the wall into DC power for your PC?"
    }
  ];

  const guide = document.querySelector("#parts");
  const grid = document.querySelector("#partGrid");
  const toggle = document.querySelector("#quizToggle");
  const next = document.querySelector("#nextQuestion");
  const question = document.querySelector("#question");
  const score = document.querySelector("#score");
  const name = document.querySelector("#partName");
  const description = document.querySelector("#partDescription");
  const tip = document.querySelector("#partTip");
  let remaining = [];
  let answer = null;
  let points = 0;

  for (const part of parts) {
    const card = document.createElement("button");
    card.className = "part-card";
    const image = document.createElement("img");
    image.src = "assets/guide/" + part.image + ".png";
    image.alt = "";
    card.append(image, part.label);
    card.addEventListener("click", () => {
      if (!answer) showPart(part);
      else checkAnswer(part, card);
    });
    grid.append(card);
  }

  function showPart(part) {
    const selected = grid.children[parts.indexOf(part)];
    for (const card of grid.children) {
      card.classList.remove("miss");
      card.setAttribute("aria-pressed", String(card === selected));
    }
    name.textContent = part.name;
    description.textContent = part.description;
    tip.textContent = "Build tip — " + part.tip;
  }

  function askQuestion() {
    // Remove a random part so each one appears exactly once.
    const index = Math.floor(Math.random() * remaining.length);
    answer = remaining.splice(index, 1)[0];
    question.textContent = answer.question;
    score.textContent = "Score " + points + " / " + parts.length;
    name.textContent = "Question " + (parts.length - remaining.length) + " of " + parts.length;
    description.textContent = "Choose the matching part above.";
    tip.textContent = "";
    next.hidden = true;
    for (const card of grid.children) {
      card.disabled = false;
      card.classList.remove("miss");
      card.removeAttribute("aria-pressed");
      delete card.dataset.sound;
    }
    grid.firstElementChild.focus({ preventScroll: true });
  }

  function checkAnswer(part, card) {
    const correct = part === answer;
    if (correct) points++;
    showPart(answer);
    name.textContent = (correct ? "Correct! " : "Answer — ") + answer.label;
    card.dataset.sound = correct ? "success" : "miss";
    card.classList.toggle("miss", !correct);
    score.textContent = "Score " + points + " / " + parts.length;
    // Lock the six buttons so a double click cannot score twice.
    for (const item of grid.children) item.disabled = true;
    next.hidden = false;
    next.textContent = remaining.length ? "Next →" : "Play again ↻";
    if (!remaining.length) {
      question.textContent = points === parts.length ? "Perfect score!" : "Quiz complete!";
    }
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: "nearest" });
  }

  function beginQuiz() {
    points = 0;
    remaining = [...parts];
    toggle.textContent = "← Exit quiz";
    askQuestion();
  }

  toggle.addEventListener("click", () => {
    if (answer) {
      for (const card of grid.children) {
        card.disabled = false;
        delete card.dataset.sound;
      }
      showPart(answer);
      answer = null;
      next.hidden = true;
      score.textContent = "";
      question.textContent = "Pick a part to see what it does.";
      toggle.textContent = "★ Take the quiz";
    } else beginQuiz();
    guide.scrollIntoView({ block: "start" });
  });

  next.addEventListener("click", () => {
    if (remaining.length) askQuestion();
    else beginQuiz();
    guide.scrollIntoView({ block: "start" });
  });

  showPart(parts[0]);
  guide.hidden = false;
})();
