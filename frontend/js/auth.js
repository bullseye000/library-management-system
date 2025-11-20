// --- auth.js ---
// Common helpers for API communication and user storage

const API = "http://127.0.0.1:5000";

// POST helper
async function postData(path, payload) {
    try {
        const res = await fetch(API + path, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });

        const data = await res.json();
        return { ok: res.ok, data };
    } catch (err) {
        console.error("postData error:", err);
        return { ok: false, data: { error: "Network error" } };
    }
}

// GET helper
async function getData(path) {
    try {
        const res = await fetch(API + path);
        const data = await res.json();
        return { ok: res.ok, data };
    } catch (err) {
        console.error("getData error:", err);
        return { ok: false, data: { error: "Network error" } };
    }
}

// Save logged-in user
function saveUser(role, user) {
    localStorage.setItem(role, JSON.stringify(user));
}

// Load logged-in user
function getUser(role) {
    const data = localStorage.getItem(role);
    return data ? JSON.parse(data) : null;
}

function logout(role) {
    localStorage.removeItem(role);
    window.location.href = "index.html";
}