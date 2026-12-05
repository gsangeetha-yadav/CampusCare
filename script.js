const DB = {
    users: "campuscare_users",
    complaints: "campuscare_complaints",
    session: "campuscare_session"
};

let currentRole = "student";
let currentUser = null;

const $ = id => document.getElementById(id);

function read(key) {
    try {
        return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
        return [];
    }
}

function write(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
}

function id(prefix) {
    return prefix + Date.now().toString(36).toUpperCase() +
        Math.random().toString(36).slice(2, 6).toUpperCase();
}

function clean(value) {
    return String(value || "").trim();
}

function message(element, text, type = "error") {
    element.textContent = text;
    element.className = "message " + type;
}

async function hashPassword(password) {
    const data = new TextEncoder().encode(password);
    const hash = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hash))
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}

function hideScreens() {
    ["welcome", "auth", "forgot", "dashboard"].forEach(id => {
        $(id).classList.add("hidden");
    });
}

function goHome() {
    hideScreens();
    $("welcome").classList.remove("hidden");
    $("headerUser").textContent = "";
}

function showLogin(role) {
    currentRole = role;
    hideScreens();
    $("auth").classList.remove("hidden");

    $("authIcon").textContent = role === "student" ? "🎓" : "👨‍💼";
    $("authTitle").textContent =
        role === "student" ? "Student Login" : "Staff Login";

    $("authSubtitle").textContent =
        role === "student"
            ? "Login with your USN and password."
            : "Login with your staff ID and password.";

    $("idLabel").textContent =
        role === "student" ? "USN / Registration Number" : "Staff ID";

    $("userId").placeholder =
        role === "student" ? "e.g. 1XX23CS001" : "Enter staff ID";

    $("nameField").classList.add("hidden");
    $("branchField").classList.add("hidden");
    $("confirmField").classList.add("hidden");

    $("authForm").reset();
    $("authSubmit").textContent = "Login";
    $("switchText").innerHTML =
        'New user? <button type="button" onclick="showRegister()">Create Account</button>';

    $("authMessage").textContent = "";
}

function showRegister() {
    $("authForm").reset();
    $("nameField").classList.remove("hidden");
    $("confirmField").classList.remove("hidden");

    if (currentRole === "student") {
        $("branchField").classList.remove("hidden");
    }

    $("authTitle").textContent =
        currentRole === "student" ? "Student Registration" : "Staff Registration";

    $("authSubtitle").textContent = "Create your CampusCare account.";
    $("authSubmit").textContent = "Create Account";
    $("switchText").innerHTML =
        'Already registered? <button type="button" onclick="showLogin(currentRole)">Login</button>';

    $("authMessage").textContent = "";
}

$("authForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const identifier = clean($("userId").value).toUpperCase();
    const password = $("password").value;
    const users = read(DB.users);

    if (password.length < 6) {
        return message($("authMessage"), "Password must have at least 6 characters.");
    }

    const existing = users.find(u =>
        u.identifier === identifier && u.role === currentRole
    );

    if (!$("confirmField").classList.contains("hidden")) {
        const name = clean($("fullName").value);
        const branch = clean($("branch").value);
        const confirm = $("confirmPassword").value;

        if (!name) {
            return message($("authMessage"), "Please enter your full name.");
        }

        if (currentRole === "student" && !branch) {
            return message($("authMessage"), "Please select your branch.");
        }

        if (password !== confirm) {
            return message($("authMessage"), "Passwords do not match.");
        }

        if (existing) {
            return message($("authMessage"), "This ID is already registered.");
        }

        const user = {
            id: id("USR-"),
            role: currentRole,
            identifier,
            name,
            branch: currentRole === "student" ? branch : "Staff",
            passwordHash: await hashPassword(password)
        };

        users.push(user);
        write(DB.users, users);

        message($("authMessage"), "Account created! You can now login.", "success");

        $("authForm").reset();
        $("nameField").classList.add("hidden");
        $("branchField").classList.add("hidden");
        $("confirmField").classList.add("hidden");

        $("authSubmit").textContent = "Login";
        $("switchText").innerHTML =
            'Already registered? <button type="button" onclick="showLogin(currentRole)">Login</button>';

        return;
    }

    if (!existing) {
        return message($("authMessage"), "Account not found. Please register first.");
    }

    const enteredHash = await hashPassword(password);

    if (enteredHash !== existing.passwordHash) {
        return message($("authMessage"), "Incorrect password.");
    }

    login(existing);
});

function login(user) {
    currentUser = user;

    sessionStorage.setItem(DB.session, JSON.stringify({
        userId: user.id
    }));

    openDashboard();
}

function openDashboard() {
    hideScreens();
    $("dashboard").classList.remove("hidden");

    $("headerUser").textContent = currentUser.name;
    $("welcomeName").textContent = "Welcome, " + currentUser.name + "!";
    $("roleText").textContent =
        currentUser.role === "student"
            ? currentUser.branch + " • Student Dashboard"
            : "Staff • Complaint Management Dashboard";

    $("userBadge").textContent = currentUser.role;
    $("sideUser").textContent = currentUser.name;

    document.querySelectorAll(".student-only").forEach(el => {
        el.classList.toggle("hidden", currentUser.role !== "student");
    });

    showTab("home");
    refreshDashboard();
}

function showForgot() {
    hideScreens();
    $("forgot").classList.remove("hidden");
    $("forgotForm").reset();
    $("forgotMessage").textContent = "";
}

$("forgotForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    const identifier = clean($("resetId").value).toUpperCase();
    const p1 = $("newPassword").value;
    const p2 = $("newPassword2").value;

    if (p1.length < 6) {
        return message($("forgotMessage"), "Password must have at least 6 characters.");
    }

    if (p1 !== p2) {
        return message($("forgotMessage"), "Passwords do not match.");
    }

    const users = read(DB.users);
    const user = users.find(u =>
        u.identifier === identifier && u.role === currentRole
    );

    if (!user) {
        return message($("forgotMessage"), "No account found with this ID.");
    }

    user.passwordHash = await hashPassword(p1);
    write(DB.users, users);

    message($("forgotMessage"), "Password reset successfully! Please login.", "success");
});

function logout() {
    sessionStorage.removeItem(DB.session);
    currentUser = null;
    goHome();
}

function showTab(tab, clickedButton) {
    ["home", "complaints", "new", "about"].forEach(name => {
        $(name + "Tab").classList.add("hidden");
    });

    $(tab + "Tab").classList.remove("hidden");

    document.querySelectorAll(".nav").forEach(button => {
        button.classList.remove("active");
    });

    if (clickedButton) {
        clickedButton.classList.add("active");
    } else {
        const nav = Array.from(document.querySelectorAll(".nav"))
            .find(button => button.textContent.toLowerCase().includes(tab === "home" ? "dashboard" : tab));
        if (nav) nav.classList.add("active");
    }

    if (tab === "complaints") renderComplaints();
    if (tab === "home") refreshDashboard();
    if (tab === "new") fillStudentDetails();
}

function getMyComplaints() {
    const all = read(DB.complaints);

    return currentUser.role === "staff"
        ? all
        : all.filter(c => c.studentId === currentUser.identifier);
}

function fillStudentDetails() {
    $("complainantName").value = currentUser.name;
    $("complainantId").value = currentUser.identifier;
    $("complainantBranch").value = currentUser.branch;
}

$("complaintForm").addEventListener("submit", function(e) {
    e.preventDefault();

    if (currentUser.role !== "student") return;

    const complaint = {
        id: id("CMP-"),
        studentId: currentUser.identifier,
        studentName: currentUser.name,
        branch: currentUser.branch,
        category: $("category").value,
        location: clean($("location").value),
        title: clean($("complaintTitle").value),
        description: clean($("description").value),
        status: "Pending",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };

    if (!complaint.category || !complaint.location ||
        !complaint.title || !complaint.description) {
        return message($("complaintMessage"), "Please complete all fields.");
    }

    const complaints = read(DB.complaints);
    complaints.unshift(complaint);
    write(DB.complaints, complaints);

    $("complaintForm").reset();
    fillStudentDetails();

    message(
        $("complaintMessage"),
        "Complaint submitted successfully! ID: " + complaint.id,
        "success"
    );

    refreshDashboard();
});

function statusClass(status) {
    return status.replace(" ", "-");
}

function complaintHTML(c) {
    const date = new Date(c.createdAt).toLocaleString();

    return `
        <div class="complaint-row">
            <div class="panel-heading">
                <div>
                    <h3>${escapeHTML(c.title)}</h3>
                    <p>Complaint ID: ${escapeHTML(c.id)}</p>
                </div>
                <span class="status ${statusClass(c.status)}">${escapeHTML(c.status)}</span>
            </div>
            <p>
                <b>Category:</b> ${escapeHTML(c.category)}<br>
                <b>Location:</b> ${escapeHTML(c.location)}<br>
                <b>Student:</b> ${escapeHTML(c.studentName)}
                (${escapeHTML(c.studentId)})<br>
                <b>Branch:</b> ${escapeHTML(c.branch)}<br>
                <b>Submitted:</b> ${escapeHTML(date)}
            </p>
            <p style="margin-top:8px">${escapeHTML(c.description)}</p>
            ${currentUser.role === "staff" ? `
                <div class="staff-controls">
                    <select id="status-${c.id}"
                        aria-label="Change complaint status">
                        <option ${c.status === "Pending" ? "selected" : ""}>Pending</option>
                        <option ${c.status === "In Process" ? "selected" : ""}>In Process</option>
                        <option ${c.status === "Resolved" ? "selected" : ""}>Resolved</option>
                    </select>
                    <button class="text-btn"
                        onclick="updateStatus('${c.id}')">Update Status</button>
                </div>
            ` : ""}
        </div>
    `;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function renderComplaints() {
    let complaints = getMyComplaints();
    const filter = $("filterStatus").value;

    if (filter !== "All") {
        complaints = complaints.filter(c => c.status === filter);
    }

    $("complaintList").innerHTML = complaints.length
        ? complaints.map(complaintHTML).join("")
        : '<div class="empty">No complaints found.</div>';
}

function updateStatus(complaintId) {
    if (currentUser.role !== "staff") return;

    const complaints = read(DB.complaints);
    const complaint = complaints.find(c => c.id === complaintId);

    if (!complaint) return;

    const selected = $("status-" + complaintId).value;

    if (!["Pending", "In Process", "Resolved"].includes(selected)) return;

    complaint.status = selected;
    complaint.updatedAt = new Date().toISOString();

    write(DB.complaints, complaints);
    renderComplaints();
    refreshDashboard();
}

function refreshDashboard() {
    if (!currentUser) return;

    const complaints = getMyComplaints();

    const counts = {
        Pending: complaints.filter(c => c.status === "Pending").length,
        "In Process": complaints.filter(c => c.status === "In Process").length,
        Resolved: complaints.filter(c => c.status === "Resolved").length
    };

    $("totalCount").textContent = complaints.length;
    $("pendingCount").textContent = counts.Pending;
    $("processCount").textContent = counts["In Process"];
    $("resolvedCount").textContent = counts.Resolved;

    $("chart").innerHTML = Object.entries(counts).map(([name, count]) => `
        <div class="chart-item">
            <b>${count}</b>
            <span>${name}</span>
        </div>
    `).join("");

    const recent = complaints.slice(0, 5);

    $("recentList").innerHTML = recent.length
        ? recent.map(c => `
            <div class="complaint-row">
                <h3>${escapeHTML(c.title)}</h3>
                <p>${escapeHTML(c.id)} • ${escapeHTML(c.category)}</p>
                <span class="status ${statusClass(c.status)}">${escapeHTML(c.status)}</span>
            </div>
        `).join("")
        : '<div class="empty">No complaints submitted yet.</div>';
}

// Restore a logged-in session after page refresh.
(function restoreSession() {
    const session = sessionStorage.getItem(DB.session);
    if (!session) return;

    try {
        const saved = JSON.parse(session);
        currentUser = read(DB.users).find(u => u.id === saved.userId);

        if (currentUser) {
            openDashboard();
        } else {
            sessionStorage.removeItem(DB.session);
        }
    } catch {
        sessionStorage.removeItem(DB.session);
    }
})();
