// ============================
// FACULTY DASHBOARD (FINAL)
// ============================

const faculty = getUser("faculty");
if (!faculty) {
    alert("Not logged in");
    location.href = "index.html";
}

// ---------------- PROFILE ----------------
document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("profile").innerHTML = `
      <div class="item">
        <b>Name:</b> ${faculty.name}<br>
        <b>Email:</b> ${faculty.email}<br>
        <b>Department:</b> ${faculty.department}
      </div>
    `;

    loadBooks();
    loadMyRequests();
    loadMyBorrows();
});


// ====================================================
// BOOK SEARCH + REQUEST
// ====================================================

let allBooks = [];

async function loadBooks() {
    const { ok, data } = await getData("/books");
    if (!ok) return;

    allBooks = data.books;
    displayBooks(allBooks);
}

function searchBooks() {
    const term = document.getElementById("searchInput").value.toLowerCase();
    const filtered = allBooks.filter(b =>
        b.title.toLowerCase().includes(term) ||
        (b.author || "").toLowerCase().includes(term)
    );
    displayBooks(filtered);
}

function displayBooks(books) {
    const box = document.getElementById("bookResults");
    box.innerHTML = "";

    books.forEach(b => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${b.title}</b><br>
            Author: ${b.author || "Unknown"}<br>
            Available: <b>${b.available}</b><br><br>
        `;

        if (b.available > 0) {
            const btn = document.createElement("button");
            btn.innerText = "Request Book";
            btn.onclick = () => requestBook(b.id);
            div.appendChild(btn);
        }

        box.appendChild(div);
    });
}


// ====================================================
// REQUEST BOOK
// ====================================================
async function requestBook(book_id) {
    const res = await postData("/request_book", {
        student_id: faculty.id,
        book_id
    });

    alert(res.data.message || "Request sent!");
    loadMyRequests();
}


// ====================================================
// MY REQUESTS
// ====================================================
async function loadMyRequests() {
    const { ok, data } = await getData(`/my_requests/${faculty.id}`);
    const box = document.getElementById("myRequests");
    box.innerHTML = "";

    if (!ok || data.requests.length === 0) {
        box.innerHTML = "<div class='item'>No requests found.</div>";
        return;
    }

    data.requests.forEach(r => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${r.book_title || r.title}</b><br>
            Requested On: ${r.request_date}<br>
            Status: <b>${r.status}</b>
        `;

        box.appendChild(div);
    });
}


// ====================================================
// MY BORROWS (FIXED + RETURN FEATURE)
// ====================================================
async function loadMyBorrows() {
    const { ok, data } = await getData(`/my_borrows/${faculty.id}`);
    const box = document.getElementById("myBorrows");
    box.innerHTML = "";

    if (!ok || data.borrows.length === 0) {
        box.innerHTML = "<div class='item'>No borrowed books.</div>";
        return;
    }

    data.borrows.forEach(b => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${b.title}</b><br>
            Approved: ${b.approve_date}<br>
            Due Date: ${b.due_date || "Not set"}<br>
            Status: <b>${b.status}</b><br><br>
        `;

        // Return book option
        if (b.status === "Borrowed") {
            const btn = document.createElement("button");
            btn.innerText = "Return Book";
            btn.style.background = "#ff9800";
            btn.onclick = () => returnBook(b.id);
            div.appendChild(btn);
        }

        box.appendChild(div);
    });
}


// ====================================================
// RETURN BOOK
// ====================================================
async function returnBook(borrow_id) {
    if (!confirm("Are you sure you want to return this book?")) return;

    const res = await postData("/return_book", { borrow_id });

    alert(res.data.message);

    loadMyBorrows();  // refresh my borrowed books
    loadBooks();      // refresh availability
}
