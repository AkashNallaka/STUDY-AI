
// Display today's date
const dateElement = document.getElementById("todayDate");

if (dateElement) {
    const today = new Date();

    dateElement.textContent = today.toLocaleDateString("en-IN", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}

// Mobile sidebar menu
const menuButton = document.getElementById("menuButton");
const sidebar = document.getElementById("sidebar");

if (menuButton && sidebar) {
    menuButton.addEventListener("click", function () {
        sidebar.classList.toggle("show");
    });
}

// Highlight selected navigation item
const navigationLinks = document.querySelectorAll(".nav-link");

navigationLinks.forEach(function (link) {
    link.addEventListener("click", function () {
        navigationLinks.forEach(function (item) {
            item.classList.remove("active");
        });

        link.classList.add("active");

        if (sidebar) {
            sidebar.classList.remove("show");
        }
    });
});

// Safely escape HTML
function escapeHTML(text) {
    return text.replace(/[&<>"']/g, function (character) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// Format AI answers
function formatAIResponse(text) {
    let safeText = escapeHTML(text);

    // Format code blocks
    const codeBlocks = [];

    safeText = safeText.replace(
        /```(\w*)\n?([\s\S]*?)```/g,
        function (match, language, code) {
            const index = codeBlocks.length;

            codeBlocks.push(
                `<pre><code>${code.trim()}</code></pre>`
            );

            return `@@CODEBLOCK${index}@@`;
        }
    );

    const lines = safeText.split("\n");
    const result = [];

    let paragraph = [];
    let listType = null;

    function formatInline(text) {
        return text
            .replace(/`([^`]+)`/g, "<code>$1</code>")
            .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
    }

    function closeList() {
        if (listType) {
            result.push(listType === "ul" ? "</ul>" : "</ol>");
            listType = null;
        }
    }

    function closeParagraph() {
        if (paragraph.length > 0) {
            result.push(
                `<p>${formatInline(paragraph.join(" "))}</p>`
            );
            paragraph = [];
        }
    }

    lines.forEach(function (line) {
        const trimmed = line.trim();

        if (!trimmed) {
            closeParagraph();
            closeList();
            return;
        }

        // Restore code blocks
        const codeMatch = trimmed.match(/^@@CODEBLOCK(\d+)@@$/);

        if (codeMatch) {
            closeParagraph();
            closeList();
            result.push(codeBlocks[Number(codeMatch[1])]);
            return;
        }

        // Headings
        const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);

        if (headingMatch) {
            closeParagraph();
            closeList();

            const level = headingMatch[1].length;

            result.push(
                `<h${level}>${formatInline(headingMatch[2])}</h${level}>`
            );

            return;
        }

        // Bullet lists
        if (/^[-*]\s+/.test(trimmed)) {
            closeParagraph();

            if (listType !== "ul") {
                closeList();
                result.push("<ul>");
                listType = "ul";
            }

            result.push(
                `<li>${formatInline(trimmed.replace(/^[-*]\s+/, ""))}</li>`
            );

            return;
        }

        // Numbered lists
        if (/^\d+\.\s+/.test(trimmed)) {
            closeParagraph();

            if (listType !== "ol") {
                closeList();
                result.push("<ol>");
                listType = "ol";
            }

            result.push(
                `<li>${formatInline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`
            );

            return;
        }

        closeList();
        paragraph.push(trimmed);
    });

    closeParagraph();
    closeList();

    return result.join("").replace(
        /@@CODEBLOCK(\d+)@@/g,
        function (match, index) {
            return codeBlocks[Number(index)];
        }
    );
}

// AI CHAT ASSISTANT
const chatForm = document.getElementById("chatForm");
const userQuestion = document.getElementById("userQuestion");
const chatMessages = document.getElementById("chatMessages");
const sendButton = document.getElementById("sendButton");

if (chatForm && userQuestion && chatMessages && sendButton) {

    chatForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const question = userQuestion.value.trim();

        if (!question) return;

        // Display user's question
        const userMessage = document.createElement("div");
        userMessage.className = "user-message";
        userMessage.textContent = question;

        chatMessages.appendChild(userMessage);

        userQuestion.value = "";
        sendButton.disabled = true;
        sendButton.textContent = "Thinking...";

        // Display loading message
        const botMessage = document.createElement("div");
        botMessage.className = "bot-message";
        botMessage.textContent = "Thinking...";

        chatMessages.appendChild(botMessage);
        chatMessages.scrollTop = chatMessages.scrollHeight;

        try {
            const response = await fetch("/ask", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    question: question
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.answer || "AI request failed.");
            }

            botMessage.innerHTML = formatAIResponse(
                data.answer || "No answer received."
            );

        } catch (error) {
            botMessage.textContent =
                error.message || "Sorry, something went wrong. Please try again.";

            console.error("Chat Error:", error);

        } finally {
            sendButton.disabled = false;
            sendButton.textContent = "Send";
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
    });
}

console.log("STUDY AI Dashboard loaded successfully!");
// SMART NOTES FUNCTIONALITY
const notesForm = document.getElementById("notesForm");
const noteTitle = document.getElementById("noteTitle");
const noteSubject = document.getElementById("noteSubject");
const noteContent = document.getElementById("noteContent");
const savedNotes = document.getElementById("savedNotes");
const saveNoteButton = document.getElementById("saveNoteButton");
const searchNotes = document.getElementById("searchNotes");

// Load saved notes
let notes = JSON.parse(localStorage.getItem("studyNotes")) || [];

// Track the note being edited
let editingIndex = -1;
let selectedSubject = "All";
// Display and search notes
function displayNotes() {
    if (!savedNotes) return;
    savedNotes.innerHTML = "";
    // Update Dashboard Notes Count
const notesCountElement = document.getElementById("notesCount");
if (notesCountElement) {
    notesCountElement.textContent = notes.length;
}
    const searchText = searchNotes
        ? searchNotes.value.toLowerCase().trim()
        : "";
    const filteredNotes = notes
        .map((note, index) => ({
            ...note,
            originalIndex: index
        }))
    .filter(note => {
        const matchesSearch =
            String(note.title || "").toLowerCase().includes(searchText) ||
            String(note.content || "").toLowerCase().includes(searchText) ||
            String(note.subject || "").toLowerCase().includes(searchText);
        const matchesSubject =
            selectedSubject === "All" ||
            (note.subject || "Other") === selectedSubject;
        return matchesSearch && matchesSubject;
    });
    if (filteredNotes.length === 0) {
        savedNotes.innerHTML = notes.length === 0
            ? "<p>No notes saved yet. Create your first note!</p>"
            : "<p>No matching notes found.</p>";
        return;
    }

    filteredNotes.forEach(function (note) {
        const index = note.originalIndex;

        const noteCard = document.createElement("div");
        noteCard.className = "saved-note-card";

        const title = document.createElement("h3");
        title.textContent = note.title;
        const subject = document.createElement("p");
        subject.textContent = "📚 Subject: " + (note.subject || "Other");
        subject.style.fontWeight = "bold";

        const content = document.createElement("p");
        content.textContent = note.content;

        // Edit button
        const editButton = document.createElement("button");
        editButton.textContent = "Edit Note";
        editButton.className = "edit-note-button";

        editButton.addEventListener("click", function () {
            noteTitle.value = note.title;
            noteSubject.value = note.subject || "Other";
            noteContent.value = note.content;
            editingIndex = index;

            saveNoteButton.textContent = "Update Note";

            noteTitle.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

            noteTitle.focus();
        });
        // Delete button
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete Note";
        deleteButton.className = "delete-note-button";

        deleteButton.addEventListener("click", function () {
            if (editingIndex === index) {
                editingIndex = -1;
                notesForm.reset();
                saveNoteButton.textContent = "Save Note";
            }

            notes.splice(index, 1);

            localStorage.setItem(
                "studyNotes",
                JSON.stringify(notes)
            );

            displayNotes();
        });

        noteCard.appendChild(title);
        noteCard.appendChild(subject);
        noteCard.appendChild(content);
        noteCard.appendChild(editButton);
        noteCard.appendChild(deleteButton);

        savedNotes.appendChild(noteCard);
    });
}
// Search notes and automatically open the folder
if (searchNotes) {
    searchNotes.addEventListener("input", function () {

        const searchText = searchNotes.value.trim();

        if (searchText.length > 0) {
            if (savedNotesPanel) {
                savedNotesPanel.style.display = "block";
            }

            if (folderArrow) {
                folderArrow.textContent = "▼";
            }
        }

        displayNotes();
    });
}
// Save or update a note
if (notesForm) {
    notesForm.addEventListener("submit", function (event) {
        event.preventDefault();
        const title = noteTitle.value.trim();
        const subject = noteSubject.value;
        const content = noteContent.value.trim();
        if (!title || !content) {
            alert("Please enter both a title and note content.");
            return;
        }
        if (editingIndex !== -1) {
            notes[editingIndex] = {
                title: title,
                subject: subject,
                content: content
            };
            editingIndex = -1;
            saveNoteButton.textContent = "Save Note";
            alert("Note updated successfully!");
        } else {
            notes.push({
                title: title,
                subject: subject,
                content: content
            });
            alert("Note saved successfully!");
        }
        localStorage.setItem(
            "studyNotes",
            JSON.stringify(notes)
        );
        notesForm.reset();
        displayNotes();
    });
}
// Show saved notes when page opens
displayNotes();
// OPEN AND CLOSE SAVED NOTES FOLDER
const toggleSavedNotes = document.getElementById("toggleSavedNotes");
const savedNotesPanel = document.getElementById("savedNotesPanel");
const folderArrow = document.getElementById("folderArrow");
if (toggleSavedNotes && savedNotesPanel) {
    toggleSavedNotes.addEventListener("click", function () {
        if (savedNotesPanel.style.display === "none") {
            savedNotesPanel.style.display = "block";
            folderArrow.textContent = "▼";
        } else {
            savedNotesPanel.style.display = "none";
            folderArrow.textContent = "▶";
        }
    });
}
// FILTER NOTES BY SUBJECT
const subjectButtons = document.querySelectorAll(".subject-filter");

subjectButtons.forEach(function (button) {
    button.addEventListener("click", function () {

        selectedSubject = button.dataset.subject;

        // Highlight selected subject
        subjectButtons.forEach(function (item) {
            item.classList.remove("active");
        });

        button.classList.add("active");

        // Open saved notes folder
        savedNotesPanel.style.display = "block";
        folderArrow.textContent = "▼";

        // Display filtered notes
        displayNotes();
    });
});
// AI QUIZ GENERATOR
const quizForm = document.getElementById("quizForm");
const quizTopic = document.getElementById("quizTopic");
const quizCount = document.getElementById("quizCount");
const quizDifficulty = document.getElementById("quizDifficulty");
const quizQuestions = document.getElementById("quizQuestions");
const generateQuizButton = document.getElementById("generateQuizButton");

let generatedQuestions = [];

// Generate quiz using Gemini AI
if (quizForm) {
    quizForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const topic = quizTopic.value.trim();
        const count = Number(quizCount.value);
        const difficulty = quizDifficulty.value;

        if (!topic) {
            alert("Please enter a topic.");
            return;
        }

        generateQuizButton.disabled = true;
        generateQuizButton.textContent = "Generating Quiz...";

        quizQuestions.textContent = "Please wait. AI is preparing your questions...";

        try {
            const response = await fetch("/generate_quiz", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    topic: topic,
                    count: count,
                    difficulty: difficulty
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Quiz generation failed.");
            }

            generatedQuestions = data.questions;

            displayQuizQuestions();

        } catch (error) {
            quizQuestions.textContent = error.message;
        } finally {
            generateQuizButton.disabled = false;
            generateQuizButton.textContent = "Generate AI Quiz";
        }
    });
}


// Display generated questions
function displayQuizQuestions() {

    quizQuestions.innerHTML = "";

    generatedQuestions.forEach(function (question, index) {

        const questionCard = document.createElement("div");
        questionCard.className = "quiz-question-card";

        const heading = document.createElement("h3");
        heading.textContent = (index + 1) + ". " + question.question;

        questionCard.appendChild(heading);

        question.options.forEach(function (option, optionIndex) {

            const label = document.createElement("label");
            label.className = "quiz-option";

            const radio = document.createElement("input");
            radio.type = "radio";
            radio.name = "question" + index;
            radio.value = option;

            const optionText = document.createElement("span");
            optionText.textContent = option;

            label.appendChild(radio);
            label.appendChild(optionText);

            questionCard.appendChild(label);
        });

        quizQuestions.appendChild(questionCard);
    });

    const checkButton = document.createElement("button");
    checkButton.type = "button";
    checkButton.textContent = "Submit Quiz";
    checkButton.id = "checkQuizButton";

    checkButton.addEventListener("click", checkQuizAnswers);

    quizQuestions.appendChild(checkButton);
}

// Check quiz answers
function checkQuizAnswers() {

    let score = 0;

    generatedQuestions.forEach(function (question, index) {

        const selected = document.querySelector(
            'input[name="question' + index + '"]:checked'
        );

        const questionCard = quizQuestions.children[index];

        const result = document.createElement("p");

        if (selected && selected.value === question.correct_answer) {
            score++;
            result.textContent = "Correct answer!";
            result.style.color = "green";
        } else {
            result.textContent =
                "Correct answer: " + question.correct_answer;
            result.style.color = "red";
        }

        const explanation = document.createElement("p");
        explanation.textContent = "Explanation: " + question.explanation;

        questionCard.appendChild(result);
        questionCard.appendChild(explanation);
    });

    // Display score
    const scoreDisplay = document.createElement("h2");
    scoreDisplay.textContent =
        "Your Score: " + score + " / " + generatedQuestions.length;

    quizQuestions.appendChild(scoreDisplay);
    // Update completed quiz count
let completedQuizCount = Number(
    localStorage.getItem("completedQuizzes") || 0
);
completedQuizCount++;
localStorage.setItem("completedQuizzes", completedQuizCount);
// Update Dashboard
const quizzesCountElement =
    document.getElementById("quizzesCount");
if (quizzesCountElement) {
    quizzesCountElement.textContent = completedQuizCount;
}
    // Disable Submit Quiz button
    document.getElementById("checkQuizButton").disabled = true;

    // Create Restart Quiz button
    const restartButton = document.createElement("button");

    restartButton.textContent = "🔄 Take Another Quiz";
    restartButton.id = "restartQuizButton";
    restartButton.type = "button";

    restartButton.addEventListener("click", function () {
        quizQuestions.innerHTML = "";
        generatedQuestions = [];
        quizForm.reset();
        generateQuizButton.disabled = false;
        generateQuizButton.textContent = "Generate AI Quiz";
        quizTopic.focus();
    });
    // Show Restart button after completing the quiz
    quizQuestions.appendChild(restartButton);
}
// STUDY PLANNER
const plannerForm = document.getElementById("plannerForm");
const taskTitle = document.getElementById("taskTitle");
const taskSubject = document.getElementById("taskSubject");
const taskDate = document.getElementById("taskDate");
const taskDescription = document.getElementById("taskDescription");
const studyTasksContainer = document.getElementById("studyTasks");

// Load previously saved tasks
let studyTasks = JSON.parse(localStorage.getItem("studyTasks")) || [];

// STUDY CALENDAR
let currentCalendarDate = new Date();
let selectedCalendarDate = getLocalDateString(new Date());

function getLocalDateString(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

// Display the monthly calendar
function renderStudyCalendar() {
    const calendarMonth = document.getElementById("calendarMonth");
    const calendarDays = document.getElementById("calendarDays");

    if (!calendarMonth || !calendarDays) return;

    const year = currentCalendarDate.getFullYear();
    const month = currentCalendarDate.getMonth();

    const monthName = currentCalendarDate.toLocaleString("en-US", {
        month: "long",
        year: "numeric"
    });

    calendarMonth.textContent = monthName;
    calendarDays.innerHTML = "";

    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    // Empty spaces before the first day
    for (let i = 0; i < firstDay; i++) {
        const emptyDay = document.createElement("div");
        calendarDays.appendChild(emptyDay);
    }

    // Create calendar dates
    for (let day = 1; day <= totalDays; day++) {
        const date = new Date(year, month, day);
        const dateString = getLocalDateString(date);

        const dayButton = document.createElement("button");
        dayButton.type = "button";
        dayButton.className = "calendar-day";
        dayButton.textContent = day;

        const tasksOnDate = studyTasks.filter(function (task) {
            return task.date === dateString;
        });

        if (tasksOnDate.length > 0) {
            dayButton.classList.add("has-tasks");
        }

        if (dateString === selectedCalendarDate) {
            dayButton.classList.add("selected-day");
        }

        dayButton.addEventListener("click", function () {
            selectedCalendarDate = dateString;
            renderStudyCalendar();
            displaySelectedDateTasks();
        });

        calendarDays.appendChild(dayButton);
    }

    displaySelectedDateTasks();
}

// Display tasks for the selected date
function displaySelectedDateTasks() {
    const selectedDateTasks = document.getElementById("selectedDateTasks");

    if (!selectedDateTasks) return;

    selectedDateTasks.innerHTML = "";

    const heading = document.createElement("h4");
    heading.textContent = "Study Tasks for " + selectedCalendarDate;
    selectedDateTasks.appendChild(heading);

    const matchingTasks = studyTasks.filter(function (task) {
        return task.date === selectedCalendarDate;
    });
    if (matchingTasks.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No study tasks scheduled for this date.";
        selectedDateTasks.appendChild(message);
        return;
    }
    matchingTasks.forEach(function (task) {
        const taskItem = document.createElement("p");
        taskItem.textContent =
            (task.completed ? "✅ " : "📚 ") + task.title;
        selectedDateTasks.appendChild(taskItem);
    });
}
// Previous month
const prevMonthButton = document.getElementById("prevMonth");
const nextMonthButton = document.getElementById("nextMonth");

if (prevMonthButton && nextMonthButton) {
    prevMonthButton.addEventListener("click", function () {
        currentCalendarDate.setDate(1);
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() - 1);
        renderStudyCalendar();
    });
    nextMonthButton.addEventListener("click", function () {
        currentCalendarDate.setDate(1);
        currentCalendarDate.setMonth(currentCalendarDate.getMonth() + 1);
        renderStudyCalendar();
    });
}
// Display all study tasks
function displayStudyTasks() {
    studyTasksContainer.innerHTML = "";
    renderStudyCalendar();
    // Update Study Progress Tracker
const totalTasksElement = document.getElementById("totalTasks");
const completedTasksElement = document.getElementById("completedTasks");
const pendingTasksElement = document.getElementById("pendingTasks");
const progressPercentageElement = document.getElementById("progressPercentage");
const progressFill = document.getElementById("progressFill");

const total = studyTasks.length;

const completed = studyTasks.filter(function (task) {
    return task.completed;
}).length;

const pending = total - completed;

const percentage = total === 0
    ? 0
    : Math.round((completed / total) * 100);

if (totalTasksElement && completedTasksElement &&
    pendingTasksElement && progressPercentageElement && progressFill) {

    totalTasksElement.textContent = total;
    completedTasksElement.textContent = completed;
    pendingTasksElement.textContent = pending;

    progressPercentageElement.textContent = percentage + "% Completed";
    progressFill.style.width = percentage + "%";
}
    if (studyTasks.length === 0) {
        studyTasksContainer.textContent = "No study tasks added yet.";
        return;
    }
    studyTasks.forEach(function (task) {
        const card = document.createElement("div");
        card.className = "study-task-card";

        const title = document.createElement("h3");
        title.textContent = task.title;

        const subject = document.createElement("p");
        subject.textContent = "Subject: " + task.subject;

        const date = document.createElement("p");
        date.textContent = "Study Date: " + task.date;

        const description = document.createElement("p");
        description.textContent = task.description;

        const status = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = task.completed;
        status.appendChild(checkbox);
        status.appendChild(document.createTextNode(" Mark as completed"));
        if (task.completed) {
            title.style.textDecoration = "line-through";
            title.style.color = "green";
            status.style.color = "green";
        }
        // Mark task as completed or incomplete
        checkbox.addEventListener("change", function () {
            task.completed = checkbox.checked;
            localStorage.setItem("studyTasks", JSON.stringify(studyTasks));
            displayStudyTasks();
        });
        // Edit Task button
const editButton = document.createElement("button");
editButton.textContent = "Edit Task";
editButton.type = "button";
editButton.className = "edit-note-button";

editButton.addEventListener("click", function () {
    const updatedTitle = prompt("Enter task title:", task.title);
    if (updatedTitle === null) return;

    const updatedSubject = prompt("Enter subject:", task.subject);
    if (updatedSubject === null) return;

    const updatedDate = prompt("Enter study date (YYYY-MM-DD):", task.date);
    if (updatedDate === null) return;

    const updatedDescription = prompt("Enter task description:", task.description);
    if (updatedDescription === null) return;

    if (!updatedTitle.trim() || !updatedSubject.trim() ||
        !updatedDate.trim() || !updatedDescription.trim()) {
        alert("Please fill in all task details.");
        return;
    }

    task.title = updatedTitle.trim();
    task.subject = updatedSubject.trim();
    task.date = updatedDate.trim();
    task.description = updatedDescription.trim();

    localStorage.setItem("studyTasks", JSON.stringify(studyTasks));
    displayStudyTasks();

    alert("Study task updated successfully!");
});
        // Delete button
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete Task";
        deleteButton.type = "button";
        deleteButton.className = "delete-note-button";
        deleteButton.addEventListener("click", function () {
            studyTasks = studyTasks.filter(function (item) {
                return item.id !== task.id;
            });
            localStorage.setItem("studyTasks", JSON.stringify(studyTasks));
            displayStudyTasks();
        });
        card.appendChild(title);
        card.appendChild(subject);
        card.appendChild(date);
        card.appendChild(description);
        card.appendChild(editButton);
        card.appendChild(status);
        card.appendChild(document.createElement("br"));
        card.appendChild(deleteButton);
        studyTasksContainer.appendChild(card);
    });
}
// Add a new study task
plannerForm.addEventListener("submit", function (event) {
    event.preventDefault();
    const newTask = {
        id: Date.now(),
        title: taskTitle.value.trim(),
        subject: taskSubject.value,
        date: taskDate.value,
        description: taskDescription.value.trim(),
        completed: false
    };
    studyTasks.push(newTask);
    localStorage.setItem("studyTasks", JSON.stringify(studyTasks));
    plannerForm.reset();
    displayStudyTasks();
    alert("Study task added successfully!");
});
// Show saved tasks when the page opens
displayStudyTasks();
// STUDY TASKS SEARCH AND FOLDER

const studyTasksSearchBox = document.getElementById("searchStudyTasks");
const studyTasksFolderButton = document.getElementById("toggleStudyTasks");
const studyTasksFolderPanel = document.getElementById("studyTasksPanel");
const studyTasksFolderArrow = document.getElementById("studyTasksArrow");
// Open and close the folder
if (studyTasksFolderButton && studyTasksFolderPanel && studyTasksFolderArrow) {
    studyTasksFolderButton.addEventListener("click", function () {
        if (studyTasksFolderPanel.style.display === "none") {
            studyTasksFolderPanel.style.display = "block";
            studyTasksFolderArrow.textContent = "▼";
        } else {
            studyTasksFolderPanel.style.display = "none";
            studyTasksFolderArrow.textContent = "▶";
        }
    });
}
// Search tasks while typing
if (studyTasksSearchBox && studyTasksFolderPanel && studyTasksFolderArrow) {
    studyTasksSearchBox.addEventListener("input", function () {
        const searchText = studyTasksSearchBox.value.toLowerCase().trim();
        // Automatically open the folder
        studyTasksFolderPanel.style.display = "block";
        studyTasksFolderArrow.textContent = "▼";
        const taskCards = studyTasksContainer.querySelectorAll(".study-task-card");
        taskCards.forEach(function (card) {
            const taskText = card.textContent.toLowerCase();
            if (taskText.includes(searchText)) {
                card.style.display = "";
            } else {
                card.style.display = "none";
            }
        });
    });
}

// STUDY REMINDERS
const enableRemindersButton = document.getElementById("enableStudyReminders");
const reminderStatus = document.getElementById("reminderStatus");

// Check study tasks that are due today
function checkStudyReminders() {
    if (!("Notification" in window)) {
        reminderStatus.textContent = "Your browser does not support notifications.";
        return;
    }

    if (Notification.permission !== "granted") {
        return;
    }

    const today = getLocalDateString(new Date());

    let sentReminders = JSON.parse(
        localStorage.getItem("studyReminderSent") || "{}"
    );

    studyTasks.forEach(function (task) {
        if (task.date === today && !task.completed) {

            const reminderKey = today + "_" + task.id;

            if (!sentReminders[reminderKey]) {
                new Notification("🔔 STUDY AI Reminder", {
                    body: "Today's study task: " + task.title
                });

                sentReminders[reminderKey] = true;
            }
        }
    });

    localStorage.setItem(
        "studyReminderSent",
        JSON.stringify(sentReminders)
    );
}

// Enable browser notifications
if (enableRemindersButton && reminderStatus) {
    enableRemindersButton.addEventListener("click", async function () {

        if (!("Notification" in window)) {
            reminderStatus.textContent =
                "Your browser does not support notifications.";
            return;
        }

        const permission = await Notification.requestPermission();

        if (permission === "granted") {
            reminderStatus.textContent =
                "✅ Study reminders enabled!";

            checkStudyReminders();
        } else {
            reminderStatus.textContent =
                "Please allow notifications in your browser settings.";
        }
    });
}
// Check for due tasks every 60 seconds
setInterval(checkStudyReminders, 60000);
// Check notification permission when the page loads
if ("Notification" in window && reminderStatus) {
    if (Notification.permission === "granted") {
        reminderStatus.textContent =
            "✅ Study reminders enabled!";
        checkStudyReminders();
    } else if (Notification.permission === "denied") {
        reminderStatus.textContent =
            "❌ Notifications are blocked. Please allow them in Chrome settings.";
    }
}
// Load completed quiz count on dashboard
const quizzesCountElement =
    document.getElementById("quizzesCount");
if (quizzesCountElement) {
    quizzesCountElement.textContent =
        localStorage.getItem("completedQuizzes") || 0;
}

// STUDY HOURS TIMER

const studyTimerDisplay = document.getElementById("studyTimerDisplay");
const startStudyTimerButton = document.getElementById("startStudyTimer");
const stopStudyTimerButton = document.getElementById("stopStudyTimer");
const restartStudyTimerButton = document.getElementById("restartStudyTimer");
const studyTimerStatus = document.getElementById("studyTimerStatus");
const studyHoursCount = document.getElementById("studyHoursCount");
// Set the initial timer status
if (studyTimerStatus &&
    !localStorage.getItem("studySessionStart")) {
    studyTimerStatus.textContent =
        "⏸ Timer is paused. Click Start Studying.";
}
let studyTimerInterval = null;

// Get saved study time
function getSavedStudySeconds() {
    return Number(localStorage.getItem("totalStudySeconds") || 0);
}

// Calculate current study time
function getCurrentStudySeconds() {
    const savedSeconds = getSavedStudySeconds();
    const startTime = Number(localStorage.getItem("studySessionStart") || 0);

    if (startTime) {
        return savedSeconds + Math.floor((Date.now() - startTime) / 1000);
    }

    return savedSeconds;
}

// Format timer
function formatStudyTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;

    return (
        String(hours).padStart(2, "0") + ":" +
        String(minutes).padStart(2, "0") + ":" +
        String(remainingSeconds).padStart(2, "0")
    );
}

// Update timer display and dashboard
function updateStudyTimer() {
    const totalSeconds = getCurrentStudySeconds();

    if (studyTimerDisplay) {
        studyTimerDisplay.textContent = formatStudyTime(totalSeconds);
    }

    if (studyHoursCount) {
        studyHoursCount.textContent = (totalSeconds / 3600).toFixed(2);
    }
    updateDailyGoalProgress();
}
// Start studying
if (startStudyTimerButton) {
    startStudyTimerButton.addEventListener("click", function () {

        if (localStorage.getItem("studySessionStart")) {
            return;
        }

        localStorage.setItem("studySessionStart", Date.now());

        if (studyTimerStatus) {
            studyTimerStatus.textContent = "📚 You are studying!";
        }
        updateStudyTimer();
        if (!studyTimerInterval) {
    studyTimerInterval = setInterval(function () {
        updateStudyTimer();
        updateDailyGoalProgress();
    }, 1000);
}
    });
}
// Stop studying
if (stopStudyTimerButton) {
    stopStudyTimerButton.addEventListener("click", function () {
        const startTime = Number(
            localStorage.getItem("studySessionStart") || 0
        );
        if (!startTime) {
            return;
        }
        const elapsedSeconds = Math.floor(
            (Date.now() - startTime) / 1000
        );
        const totalSeconds = getSavedStudySeconds() + elapsedSeconds;
        localStorage.setItem("totalStudySeconds", totalSeconds);
// Save today's study time
const today = getLocalDateString(new Date());
const dailyKey = "dailyStudySeconds_" + today;
const previousDailySeconds = Number(
    localStorage.getItem(dailyKey) || 0
);
localStorage.setItem(
    dailyKey,
    previousDailySeconds + elapsedSeconds
);
localStorage.removeItem("studySessionStart");
        clearInterval(studyTimerInterval);
        studyTimerInterval = null;
        if (studyTimerStatus) {
            studyTimerStatus.textContent = "✅ Study session completed!";
        }
        updateStudyTimer();
    });
}
// Restart Study Timer
if (restartStudyTimerButton) {
    restartStudyTimerButton.addEventListener("click", function () {
        // Stop the running timer
        if (studyTimerInterval) {
            clearInterval(studyTimerInterval);
            studyTimerInterval = null;
        }
        // Reset total study time
        localStorage.setItem("totalStudySeconds", "0");
        // Reset today's study time
        const today = getLocalDateString(new Date());
        const dailyKey = "dailyStudySeconds_" + today;
        localStorage.setItem(dailyKey, "0");
        // Remove active session
        localStorage.removeItem("studySessionStart");
        // Display zero time
        studyTimerDisplay.textContent = "00:00:00";
        // Update dashboard
        updateStudyTimer();
        // Update daily goal progress
        dailyGoalProgress.textContent = "0% Completed";
        dailyGoalFill.style.width = "0%";
        dailyGoalStatus.textContent =
            "0.00 hours studied out of " +
            dailyGoalHours.value + " hours. Keep going!";
        // Update status
        studyTimerStatus.textContent =
            "⏸ Timer reset. Click Start Studying to begin.";
        alert("Study timer reset successfully!");
    });
}
// DAILY STUDY GOAL
const dailyGoalHours = document.getElementById("dailyGoalHours");
const saveDailyGoalButton = document.getElementById("saveDailyGoal");
const dailyGoalProgress = document.getElementById("dailyGoalProgress");
const dailyGoalFill = document.getElementById("dailyGoalFill");
const dailyGoalStatus = document.getElementById("dailyGoalStatus");
// Load saved daily goal
if (dailyGoalHours) {
    dailyGoalHours.value =
        localStorage.getItem("dailyGoalHours") || 2;
}
// Get today's saved study seconds
function getDailyStudySeconds() {
    const today = getLocalDateString(new Date());
    return Number(
        localStorage.getItem("dailyStudySeconds_" + today) || 0
    );
}
// Update daily goal progress
function updateDailyGoalProgress() {
    if (!dailyGoalHours || !dailyGoalProgress ||
        !dailyGoalFill || !dailyGoalStatus) {
        return;
    }
    const goal = Number(dailyGoalHours.value);
    if (goal <= 0 || !Number.isFinite(goal)) return;
    let studiedSeconds = getDailyStudySeconds();
    // Include the currently running study session
    const startTime = Number(
        localStorage.getItem("studySessionStart") || 0
    );
    if (startTime) {
        const startDate = getLocalDateString(new Date(startTime));
        const today = getLocalDateString(new Date());

        if (startDate === today) {
            studiedSeconds += Math.floor(
                (Date.now() - startTime) / 1000
            );
        }
    }

    const goalSeconds = goal * 3600;

    const percentage = Math.min(
        Math.round((studiedSeconds / goalSeconds) * 100),
        100
    );

    dailyGoalProgress.textContent = percentage + "% Completed";
    dailyGoalFill.style.width = percentage + "%";

    const studiedHours = (studiedSeconds / 3600).toFixed(2);

    if (percentage >= 100) {
        dailyGoalStatus.textContent =
            "🎉 Congratulations! Daily study goal completed!";
    } else {
        dailyGoalStatus.textContent =
            studiedHours + " hours studied out of " +
            goal + " hours. Keep going!";
    }
}
// Save daily goal
if (saveDailyGoalButton) {
    saveDailyGoalButton.addEventListener("click", function () {
        const goal = Number(dailyGoalHours.value);
        if (!Number.isFinite(goal) || goal <= 0) {
            alert("Please enter a valid study goal.");
            return;
        }
        localStorage.setItem("dailyGoalHours", goal);
        updateDailyGoalProgress();
        alert("Daily study goal saved successfully!");
    });
}
// Initialize Daily Study Goal progress
updateDailyGoalProgress();
// Handle an active session when the page refreshes
const previousStartTime = Number(
    localStorage.getItem("studySessionStart") || 0
);
if (previousStartTime) {
    const elapsedSeconds = Math.floor(
        (Date.now() - previousStartTime) / 1000
    );
    // Save the elapsed study time
    const totalSeconds =
        getSavedStudySeconds() + elapsedSeconds;
    localStorage.setItem("totalStudySeconds", totalSeconds);
    // Save the time to the date when studying started
    const sessionDate = getLocalDateString(
        new Date(previousStartTime)
    );
    const dailyKey = "dailyStudySeconds_" + sessionDate;
    const previousDailySeconds = Number(
        localStorage.getItem(dailyKey) || 0
    );
    localStorage.setItem(
        dailyKey,
        previousDailySeconds + elapsedSeconds
    );
    // Stop the previous session
    localStorage.removeItem("studySessionStart");
    if (studyTimerStatus) {
        studyTimerStatus.textContent =
            "⏸ Previous session paused. Click Start to continue.";
    }
}
// Display saved study time without starting the timer
updateStudyTimer();

