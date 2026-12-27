const form = document.getElementById("signup");
const status = document.getElementById("status");
const scene = document.querySelector(".scene");
const buddy = document.querySelector(".buddy");
const bubbles = [...document.querySelectorAll(".bubble")];
const fields = ["name", "email", "phone", "password"].map((id) => document.getElementById(id));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const rules = {
    name: [(v) => /\p{L}.*\p{L}/u.test(v), "Please enter your name (at least 2 letters)."],
    email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), "That email doesn't look right."],
    phone: [(v) => /^\+?\d{10,13}$/.test(v.replace(/[\s()-]/g, "")), "Enter a phone number with 10 to 13 digits."],
    password: [(v) => v.length >= 8, "Use at least 8 characters for the password."],
};

// Bubble to stand on after 0, 1, 2, 3 and 4 completed fields
const route = [0, 1, 2, 3, 0];
const done = fields.map(() => false);

let stop = 0;
let position = null;
let frame = 0;
let moodTimer = 0;
let typingTimer = 0;

const isValid = (field) => rules[field.id][0](field.value);

function restingMood() {
    if (done.every(Boolean)) return "party";
    const active = document.activeElement;
    if (active && active.id === "password") return "shy";
    return fields.includes(active) ? "watch" : "idle";
}

// Show a mood; with a duration, fall back to the resting mood afterwards
function setMood(mood, duration) {
    clearTimeout(moodTimer);
    buddy.dataset.mood = mood;
    if (duration) {
        moodTimer = setTimeout(() => (buddy.dataset.mood = restingMood()), duration);
    }
}

// Where the character's top-left corner goes so its feet rest on a bubble
function perch(index) {
    const s = scene.getBoundingClientRect();
    const b = bubbles[index].getBoundingClientRect();
    return {
        x: b.left - s.left + b.width / 2 - buddy.offsetWidth / 2,
        y: b.top - s.top - buddy.offsetHeight + 5,
    };
}

function place(point) {
    position = point;
    buddy.style.transform = `translate(${point.x}px, ${point.y}px)`;
}

function jumpTo(index) {
    cancelAnimationFrame(frame);
    buddy.classList.remove("jumping");
    if (reducedMotion.matches) return place(perch(index));

    const from = position;
    const to = perch(index);
    // Keep the top of the arc on screen
    const height = Math.max(30, Math.min(130, Math.min(from.y, to.y) - 4));
    const start = performance.now();
    buddy.classList.add("jumping");

    frame = requestAnimationFrame(function step(now) {
        const t = Math.min(1, Math.max(0, (now - start) / 800));
        place({
            x: from.x + (to.x - from.x) * t,
            y: from.y + (to.y - from.y) * t - 4 * height * t * (1 - t),
        });
        if (t < 1) {
            frame = requestAnimationFrame(step);
            return;
        }
        buddy.classList.remove("jumping");
        const bubble = bubbles[index];
        bubble.classList.remove("landed");
        void bubble.offsetWidth; // restart the bounce
        bubble.classList.add("landed");
    });
}

// Check one field, update the face, and jump if the progress changed
function commit(i) {
    clearTimeout(typingTimer);
    const field = fields[i];
    const empty = field.value.trim() === "";
    const valid = !empty && isValid(field);

    done[i] = valid;
    field.classList.toggle("ok", valid);
    field.classList.toggle("bad", !valid && !empty);
    field.setAttribute("aria-invalid", String(!valid && !empty));

    const count = done.filter(Boolean).length;
    if (count !== stop) {
        stop = count;
        jumpTo(route[count]);
    }

    if (valid) {
        const complete = count === fields.length;
        status.textContent = complete ? "All filled in. Press Sign In!" : `Nice! ${fields.length - count} to go.`;
        setMood(complete ? "party" : "happy", complete ? 0 : 1600);
    } else if (!empty) {
        status.textContent = rules[field.id][1];
        setMood("sad", 2200);
    } else {
        setMood(restingMood());
    }
}

fields.forEach((field, i) => {
    field.addEventListener("focus", () => {
        // let a happy or sad reaction finish first
        if (!["happy", "sad"].includes(buddy.dataset.mood) || field.id === "password") {
            setMood(restingMood());
        }
    });

    field.addEventListener("blur", () => {
        if (buddy.dataset.mood === "watch" || buddy.dataset.mood === "shy") setMood("idle");
    });

    field.addEventListener("input", () => {
        clearTimeout(typingTimer);
        field.classList.remove("bad");
        setMood(restingMood());
        // The last field has nothing to tab to, so react after a short pause
        if (field.id === "password" && isValid(field)) {
            typingTimer = setTimeout(() => commit(i), 900);
        }
    });

    field.addEventListener("change", () => commit(i));

    field.addEventListener("keydown", (event) => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        commit(i);
        const next = fields.find((f, j) => j !== i && !done[j]);
        if (!done[i]) return;
        if (next) next.focus();
        else form.requestSubmit();
    });
});

form.noValidate = true;
form.addEventListener("submit", (event) => {
    event.preventDefault();
    fields.forEach((_, i) => commit(i));
    const first = fields.find((_, i) => !done[i]);

    if (first) {
        first.classList.add("bad");
        first.focus();
        status.textContent = rules[first.id][1];
        setMood("sad", 2200);
        return;
    }
    status.textContent = `You're all set, ${fields[0].value.trim()}! (Demo: nothing is sent.)`;
    setMood("party");
});

const snap = () => {
    cancelAnimationFrame(frame);
    buddy.classList.remove("jumping");
    place(perch(route[stop]));
};
new ResizeObserver(snap).observe(scene);
window.addEventListener("load", snap);
snap();
