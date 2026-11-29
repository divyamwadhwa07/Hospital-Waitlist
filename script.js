"use strict";

const STORAGE_KEY = "patientAppointmentWaitlist";
const STAFF_USERNAME = "staff";
const STAFF_PASSWORD = "123";

const DOCTORS = ["Dr. Sharma", "Dr. Singh", "Dr. Verma"];
const APPOINTMENT_TIMES = ["9:00 AM", "10:00 AM", "11:00 AM"];

const message = document.getElementById("message");
const loginView = document.getElementById("loginView");
const patientView = document.getElementById("patientView");
const staffView = document.getElementById("staffView");

const patientLoginForm = document.getElementById("patientLoginForm");
const staffLoginForm = document.getElementById("staffLoginForm");
const patientRequestForm = document.getElementById("patientRequestForm");

const patientAppointments = document.getElementById("patientAppointments");
const staffRequests = document.getElementById("staffRequests");
const slotsTable = document.getElementById("slots");

let appState;
let currentUser = null;

function createInitialState() {
    const slots = [];

    DOCTORS.forEach(function (doctor, doctorIndex) {
        APPOINTMENT_TIMES.forEach(function (time, timeIndex) {
            slots.push({
                id: "slot-" + doctorIndex + "-" + timeIndex,
                doctor: doctor,
                time: time,
                requestId: null
            });
        });
    });

    return {
        requests: [],
        slots: slots
    };
}

function showMessage(text, isError) {
    message.textContent = text;
    message.classList.toggle("error", Boolean(isError));
}

function loadState() {
    const savedState = localStorage.getItem(STORAGE_KEY);

    if (!savedState) {
        const initialState = createInitialState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initialState));
        return initialState;
    }

    const parsedState = JSON.parse(savedState);
    if (!parsedState || !Array.isArray(parsedState.requests) ||
        !Array.isArray(parsedState.slots)) {
        throw new Error("Saved appointment data has an invalid format.");
    }

    return parsedState;
}

function saveState(nextState) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
        appState = nextState;
        return true;
    } catch (error) {
        showMessage(
            "Your changes could not be saved in this browser. Check storage settings and try again.",
            true
        );
        return false;
    }
}

function createId() {
    return Date.now().toString(36) + "-" +
        Math.random().toString(36).slice(2, 9);
}

function createCell(text) {
    const cell = document.createElement("td");
    cell.textContent = text;
    return cell;
}

function createEmptyRow(columnCount, text) {
    const row = document.createElement("tr");
    const cell = createCell(text);

    cell.colSpan = columnCount;
    cell.className = "empty-state";
    row.appendChild(cell);
    return row;
}

function getSlotById(slotId) {
    return appState.slots.find(function (slot) {
        return slot.id === slotId;
    });
}

function renderPatientAppointments() {
    patientAppointments.replaceChildren();

    const myRequests = appState.requests.filter(function (request) {
        return request.patientName.toLowerCase() === currentUser.name.toLowerCase();
    });

    if (myRequests.length === 0) {
        patientAppointments.appendChild(
            createEmptyRow(3, "You have not sent any appointment requests yet.")
        );
        return;
    }

    myRequests.forEach(function (request) {
        const row = document.createElement("tr");
        const assignedSlot = request.assignedSlotId
            ? getSlotById(request.assignedSlotId)
            : null;
        const appointmentText = assignedSlot
            ? assignedSlot.doctor + " at " + assignedSlot.time
            : "Not assigned yet";

        row.append(
            createCell(request.preferredDoctor),
            createCell(request.status),
            createCell(appointmentText)
        );
        patientAppointments.appendChild(row);
    });
}

function createAssignmentCell(request) {
    const cell = document.createElement("td");
    const availableSlots = appState.slots.filter(function (slot) {
        return slot.requestId === null;
    });

    if (request.status !== "Waiting") {
        cell.textContent = "Appointment assigned";
        return cell;
    }

    const slotSelect = document.createElement("select");
    slotSelect.setAttribute("aria-label", "Appointment time for " + request.patientName);
    slotSelect.dataset.requestId = request.id;

    if (availableSlots.length === 0) {
        const option = document.createElement("option");
        option.value = "";
        option.textContent = "No available times";
        slotSelect.appendChild(option);
        slotSelect.disabled = true;
    } else {
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Choose a time";
        slotSelect.appendChild(placeholder);

        availableSlots.forEach(function (slot) {
            const option = document.createElement("option");
            option.value = slot.id;
            option.textContent = slot.doctor + " - " + slot.time;
            slotSelect.appendChild(option);
        });
    }

    const assignButton = document.createElement("button");
    assignButton.type = "button";
    assignButton.textContent = "Allot time";
    assignButton.dataset.assignRequestId = request.id;
    assignButton.disabled = availableSlots.length === 0;

    cell.append(slotSelect, assignButton);
    return cell;
}

function renderStaffRequests() {
    staffRequests.replaceChildren();

    if (appState.requests.length === 0) {
        staffRequests.appendChild(
            createEmptyRow(4, "There are no appointment requests yet.")
        );
        return;
    }

    appState.requests.forEach(function (request) {
        const row = document.createElement("tr");

        row.append(
            createCell(request.patientName),
            createCell(request.preferredDoctor),
            createCell(request.status),
            createAssignmentCell(request)
        );
        staffRequests.appendChild(row);
    });
}

function renderSchedule() {
    slotsTable.replaceChildren();

    appState.slots.forEach(function (slot) {
        const row = document.createElement("tr");
        const assignedRequest = slot.requestId
            ? appState.requests.find(function (request) {
                return request.id === slot.requestId;
            })
            : null;
        const actionCell = document.createElement("td");

        row.append(
            createCell(slot.doctor),
            createCell(slot.time),
            createCell(assignedRequest ? "Booked" : "Available"),
            createCell(assignedRequest ? assignedRequest.patientName : "—")
        );

        if (assignedRequest) {
            const releaseButton = document.createElement("button");
            releaseButton.type = "button";
            releaseButton.className = "danger";
            releaseButton.textContent = "Release slot";
            releaseButton.dataset.releaseSlotId = slot.id;
            actionCell.appendChild(releaseButton);
        } else {
            actionCell.textContent = "—";
        }

        row.appendChild(actionCell);
        slotsTable.appendChild(row);
    });
}

function renderViews() {
    if (!currentUser) {
        return;
    }

    if (currentUser.role === "patient") {
        renderPatientAppointments();
    } else {
        renderSchedule();
        renderStaffRequests();
    }
}

function showPatientPage(name) {
    currentUser = {
        role: "patient",
        name: name.trim()
    };

    loginView.classList.add("hidden");
    staffView.classList.add("hidden");
    patientView.classList.remove("hidden");
    document.getElementById("patientWelcome").textContent =
        "Signed in as " + currentUser.name;

    renderViews();
    showMessage("Welcome, " + currentUser.name + ".");
}

function showStaffPage() {
    currentUser = {
        role: "staff",
        name: "Staff"
    };

    loginView.classList.add("hidden");
    patientView.classList.add("hidden");
    staffView.classList.remove("hidden");
    document.getElementById("staffWelcome").textContent = "Signed in as staff.";

    renderViews();
    showMessage("Welcome to the staff workspace.");
}

function logOut() {
    currentUser = null;
    patientView.classList.add("hidden");
    staffView.classList.add("hidden");
    loginView.classList.remove("hidden");
    showMessage("You have been logged out.");
}

function handlePatientLogin(event) {
    event.preventDefault();

    const name = document.getElementById("patientLoginName").value.trim();
    if (!name) {
        showMessage("Enter your name to continue.", true);
        return;
    }

    patientLoginForm.reset();
    showPatientPage(name);
}

function handleStaffLogin(event) {
    event.preventDefault();

    const username = document.getElementById("staffUsername").value.trim();
    const password = document.getElementById("staffPassword").value;

    if (username !== STAFF_USERNAME || password !== STAFF_PASSWORD) {
        showMessage("The staff username or password is incorrect.", true);
        return;
    }

    staffLoginForm.reset();
    showStaffPage();
}

function handlePatientRequest(event) {
    event.preventDefault();

    if (!currentUser || currentUser.role !== "patient") {
        showMessage("Sign in as a patient before sending a request.", true);
        return;
    }

    const request = {
        id: createId(),
        patientName: currentUser.name,
        preferredDoctor: document.getElementById("preferredDoctor").value,
        status: "Waiting",
        assignedSlotId: null
    };

    const nextState = {
        requests: appState.requests.concat(request),
        slots: appState.slots
    };

    if (saveState(nextState)) {
        patientRequestForm.reset();
        renderViews();
        showMessage("Your appointment request has been sent to staff.");
    }
}

function handleAssignmentClick(event) {
    const button = event.target.closest("[data-assign-request-id]");
    if (!button) {
        return;
    }

    const requestId = button.dataset.assignRequestId;
    const select = staffRequests.querySelector(
        'select[data-request-id="' + requestId + '"]'
    );
    const slot = select ? getSlotById(select.value) : null;
    const request = appState.requests.find(function (item) {
        return item.id === requestId;
    });

    if (!request || request.status !== "Waiting" || !slot || slot.requestId !== null) {
        showMessage("Choose an available time before assigning this request.", true);
        return;
    }

    const nextState = {
        requests: appState.requests.map(function (item) {
            return item.id === requestId
                ? {
                    ...item,
                    status: "Scheduled",
                    assignedSlotId: slot.id
                }
                : item;
        }),
        slots: appState.slots.map(function (item) {
            return item.id === slot.id
                ? { ...item, requestId: requestId }
                : item;
        })
    };

    if (saveState(nextState)) {
        renderViews();
        showMessage(
            "An appointment was assigned to " + request.patientName +
            " for " + slot.doctor + " at " + slot.time + "."
        );
    }
}

function handleScheduleClick(event) {
    const button = event.target.closest("[data-release-slot-id]");
    if (!button) {
        return;
    }

    const slotId = button.dataset.releaseSlotId;
    const slot = getSlotById(slotId);
    if (!slot || !slot.requestId) {
        showMessage("This appointment slot is no longer booked.", true);
        return;
    }

    const requestId = slot.requestId;
    const request = appState.requests.find(function (item) {
        return item.id === requestId;
    });

    const nextState = {
        requests: appState.requests.map(function (item) {
            return item.id === requestId
                ? { ...item, status: "Waiting", assignedSlotId: null }
                : item;
        }),
        slots: appState.slots.map(function (item) {
            return item.id === slotId
                ? { ...item, requestId: null }
                : item;
        })
    };

    if (saveState(nextState)) {
        renderViews();
        showMessage(
            request.patientName + "'s appointment was released. The request is waiting for a new time."
        );
    }
}

function handleLogoutClick() {
    logOut();
}

try {
    appState = loadState();
} catch (error) {
    showMessage(
        "Saved data could not be loaded. Do not clear browser data if you need to keep existing requests.",
        true
    );
    patientLoginForm.querySelector("button").disabled = true;
    staffLoginForm.querySelector("button").disabled = true;
}

patientLoginForm.addEventListener("submit", handlePatientLogin);
staffLoginForm.addEventListener("submit", handleStaffLogin);
patientRequestForm.addEventListener("submit", handlePatientRequest);
staffRequests.addEventListener("click", handleAssignmentClick);
slotsTable.addEventListener("click", handleScheduleClick);

document.querySelectorAll("[data-logout]").forEach(function (button) {
    button.addEventListener("click", handleLogoutClick);
});
