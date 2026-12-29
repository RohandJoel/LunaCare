const chatToggle = document.getElementById("chatToggle");
const chatBox = document.getElementById("chatBox");
const chatBody = document.getElementById("chatBody");
const sendBtn = document.getElementById("sendBtn");
const userInput = document.getElementById("userInput");
const quickReplies = document.querySelectorAll("#quickReplies button");

let qaData = [];
let userProfile = {
  name: null,
  age: null,
  cycleLength: null,
  lastPeriodStart: null,
  symptoms: null,
  goals: null,
};
let onboardingStep = 0;
let onboardingActive = true;

// ----------------------------
//  CSV LOADER (SAFE PARSER)
// ----------------------------
fetch("femcare_data.csv")
  .then((res) => res.text())
  .then((text) => {
    const rows = [];
    let current = "";
    let insideQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      if (char === '"') insideQuotes = !insideQuotes;

      if ((char === "\n" || char === "\r") && !insideQuotes) {
        if (current.trim()) rows.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    if (current.trim()) rows.push(current.trim());

    qaData = rows
      .slice(1)
      .map((line) => {
        const parts = line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g);
        if (!parts || parts.length < 3) return null;
        return {
          category: parts[0].replace(/"/g, "").trim().toLowerCase(),
          question: parts[1].replace(/"/g, "").trim().toLowerCase(),
          answer: parts[2].replace(/"/g, "").trim(),
        };
      })
      .filter(Boolean);

    console.log("CSV Loaded:", qaData.length);
  })
  .catch((err) => console.error("CSV Error:", err));


// ----------------------------
//  CHATBOX TOGGLE
// ----------------------------
chatToggle.addEventListener("click", () => {
  const isOpen = chatBox.classList.contains("open");
  if (isOpen) {
    chatBox.classList.remove("open");
    setTimeout(() => (chatBox.style.display = "none"), 300);
  } else {
    chatBox.style.display = "flex";
    setTimeout(() => chatBox.classList.add("open"), 50);
  }
});

// ----------------------------
//  ADD MESSAGE TO CHAT
// ----------------------------
function addMessage(content, sender = "user") {
  const msg = document.createElement("div");
  msg.classList.add(sender === "user" ? "user-msg" : "bot-msg");

  if (sender === "user") {
    const avatar = document.createElement("img");
    avatar.src = "chatbot/assets/user_icon.jpeg";
    msg.appendChild(avatar);
  }

  const text = document.createElement("span");
  text.innerHTML = content; // HTML allowed for <br>
  msg.appendChild(text);

  chatBody.appendChild(msg);
  chatBody.scrollTop = chatBody.scrollHeight;
}

// ----------------------------
//  PERSONALIZED ANSWER BUILDER
// ----------------------------
function personalize(answer) {
  return answer
    .replace(/{{name}}/gi, userProfile.name || "friend")
    .replace(/{{age}}/gi, userProfile.age || "")
    .replace(/{{cycleLength}}/gi, userProfile.cycleLength || "")
    .replace(/{{symptoms}}/gi, userProfile.symptoms || "")
    .replace(/{{goals}}/gi, userProfile.goals || "");
}

// ----------------------------
//  ONBOARDING QUESTIONS
// ----------------------------
const onboardingQuestions = [
  "Hi! 💗 I'm FemCare Assistant. What’s your name?",
  "How old are you?",
  "Roughly how long is your menstrual cycle (in days)?",
  "When did your last period start? (Example: 2025-01-12)",
  "Any symptoms right now? (cramps, mood swings, headache, fatigue...)",
  "What is your main goal? (pain relief, cycle tracking, nutrition...)",
  "Thank you! 🎀 Your profile is set. Ask me anything now!"
];

// ----------------------------
//  HANDLE ONBOARDING ANSWERS
// ----------------------------
function handleOnboarding(answer) {
  const steps = [
    "name",
    "age",
    "cycleLength",
    "lastPeriodStart",
    "symptoms",
    "goals",
  ];

  if (onboardingStep < steps.length) {
    userProfile[steps[onboardingStep]] = answer;
  }

  onboardingStep++;

  if (onboardingStep < onboardingQuestions.length - 1) {
    addMessage(onboardingQuestions[onboardingStep], "bot");
  } else {
    onboardingActive = false;
    addMessage("Your personalized profile is ready 🎀", "bot");
    addMessage("You can ask anything related to periods, hygiene, nutrition, PMS, cycle phases…", "bot");
  }
}

// ----------------------------
//  CSV SEARCH ENGINE
// ----------------------------
// Whole words are compared, never letters inside other words ("a" must not match "relaxation").
// Rare words such as "cramp" count for more than common ones such as "period".
const FILLER_WORDS = new Set(
  ("a an the is are was be do does did i im i'm my me you your we it its this that these to of for on in at by with " +
   "from and or if so can could should would will what what's which how when why who there some any have has get got " +
   "tell about please during while need want know use best bad good really very healthy tip tips s t").split(" ")
);

// Different forms of the same word
const SAME_WORD = {
  relieve: "relief", relieving: "relief", reliefs: "relief", alleviate: "relief", alleviated: "relief", ease: "relief", easing: "relief",
  help: "relief", helps: "relief", reduce: "relief", soothe: "relief",
  food: "nutrition", foods: "nutrition", diet: "nutrition", eat: "nutrition", eating: "nutrition",
  painful: "pain", cramping: "cramp", menstruation: "period", menstrual: "period", pregnancy: "pregnant",
};

function getWords(text) {
  const words = text.toLowerCase().replace(/’/g, "'").match(/[a-z0-9']+/g) || [];
  return new Set(words.map(w => {
    if (SAME_WORD[w]) return SAME_WORD[w];
    if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
    return SAME_WORD[w] || w;
  }));
}

const NO_WORDS = ["without", "no", "not", "don't", "doesn't", "won't", "can't", "never"];
const saysNo = words => NO_WORDS.some(w => words.has(w));

// "a period while pregnant" is a different question from "pregnant on my period"
const isWhilePregnant = text => /\b(while|when|during)( [a-z']+){0,3} pregnan/i.test(text);

let wordCounts = null;

function wordWeight(word) {
  const rarity = Math.log(1 + qaData.length / (1 + Math.max(wordCounts.get(word) || 0, 4)));
  return FILLER_WORDS.has(word) ? rarity * 0.15 : rarity;
}

function totalWeight(words) {
  let total = 0;
  words.forEach(w => (total += wordWeight(w)));
  return total;
}

function getResponse(input) {
  // Count once how many questions use each word
  if (!wordCounts && qaData.length) {
    wordCounts = new Map();
    qaData.forEach(row => {
      row.words = getWords(row.question);
      row.words.forEach(w => wordCounts.set(w, (wordCounts.get(w) || 0) + 1));
    });
  }

  const inputWords = getWords(input);
  let bestMatch = null;
  let maxScore = 0;

  for (const row of qaData) {
    const shared = [...inputWords].filter(w => row.words.has(w));
    // "help" or "relief" alone does not say what the question is about
    if (!shared.some(w => w !== "relief" && !FILLER_WORDS.has(w))) continue;

    // Share of both questions that is covered by the words they have in common (0 to 1)
    let score = totalWeight(shared) / Math.sqrt(totalWeight(inputWords) * totalWeight(row.words));

    // "period pain" must not get the answer for "a period without pain"
    if (saysNo(row.words) !== saysNo(inputWords)) score *= 0.5;
    // A question about pregnancy needs an answer about pregnancy
    if (inputWords.has("pregnant") && !row.words.has("pregnant")) score *= 0.5;
    // Sharing only the word "pregnant" is too little to answer from
    if (inputWords.has("pregnant") && shared.filter(w => !FILLER_WORDS.has(w)).length === 1) score *= 0.6;
    if (isWhilePregnant(input) !== isWhilePregnant(row.question)) score *= 0.5;

    if (score > maxScore) {
      maxScore = score;
      bestMatch = row;
    }
  }

  if (bestMatch && maxScore >= 0.5) {
    return personalize(bestMatch.answer);
  }

  return "I'm still learning 💗 Try asking about cramps, cycles, hygiene, PMS, or nutrition!";
}

// ----------------------------
//  USER MESSAGE HANDLER
// ----------------------------
sendBtn.addEventListener("click", () => {
  const text = userInput.value.trim();
  if (!text) return;

  addMessage(text, "user");
  userInput.value = "";

  // First time onboarding
  if (onboardingActive) {
    handleOnboarding(text);
    return;
  }

  const reply = getResponse(text);
  setTimeout(() => addMessage(reply, "bot"), 600);
});

// ----------------------------
//  QUICK REPLIES
// ----------------------------
quickReplies.forEach((btn) => {
  btn.addEventListener("click", () => {
    const text = btn.textContent;
    addMessage(text, "user");

    // A quick button always gets its answer, even during the set-up questions
    const reply = getResponse(text);
    setTimeout(() => {
      addMessage(reply, "bot");
      // Then repeat the set-up question that is still open
      if (onboardingActive) addMessage(onboardingQuestions[onboardingStep], "bot");
    }, 500);
  });
});

// ----------------------------
//  START BOT
// ----------------------------
window.onload = () => {
  addMessage(onboardingQuestions[0], "bot");
};
