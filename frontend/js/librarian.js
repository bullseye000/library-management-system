// =========================
// LIBRARIAN DASHBOARD JS
// =========================


// ------------------- LOAD REQUESTS -------------------
async function loadRequests() {
    const { ok, data } = await getData("/requests");
    const box = document.getElementById("requests");
    box.innerHTML = "";

    if (!ok || data.requests.length === 0) {
        box.innerHTML = "<div class='item'>No pending requests.</div>";
        return;
    }

    data.requests.forEach(r => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${r.book_title}</b><br>
            Requested by: <span style='color:#58a6ff'>${r.student_name}</span><br>
            Date: ${r.request_date}<br>
            Status: <b>${r.status}</b><br><br>
        `;

        if (r.status === "Pending") {
            const approve = document.createElement("button");
            approve.innerText = "Approve";
            approve.style.marginRight = "8px";
            approve.onclick = () => updateRequest(r.id, "Approve");

            const ignore = document.createElement("button");
            ignore.innerText = "Ignore";
            ignore.style.background = "#e74c3c";
            ignore.onclick = () => updateRequest(r.id, "Ignore");

            div.appendChild(approve);
            div.appendChild(ignore);
        }

        box.appendChild(div);
    });
}


// ------------------- APPROVE / IGNORE REQUEST -------------------
async function updateRequest(id, action) {
    const res = await postData("/approve_request", {
        request_id: id,
        action
    });

    if (!res.ok) {
        alert(res.data.error || "Failed");
        return;
    }

    loadRequests();
    loadBorrows();
    loadBooks();
}


// ------------------- LOAD BORROWS -------------------
async function loadBorrows() {
    const { ok, data } = await getData("/borrows");
    const box = document.getElementById("borrows");
    box.innerHTML = "";

    if (!ok || data.borrows.length === 0) {
        box.innerHTML = "<div class='item'>No borrowed books.</div>";
        return;
    }

    data.borrows.forEach(b => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${b.book_title}</b><br>
            Borrowed by: <span style='color:#58a6ff'>${b.student_name}</span><br>
            Approved: ${b.approve_date}<br>
            Due Date: <b>${b.due_date || "Not set"}</b><br><br>
        `;

        if (!b.due_date && b.status === "Borrowed") {
            const input = document.createElement("input");
            input.placeholder = "YYYY-MM-DD";
            input.style.marginRight = "8px";

            const btn = document.createElement("button");
            btn.innerText = "Set Due Date";

            btn.onclick = async () => {
                if (!input.value) {
                    alert("Enter valid date");
                    return;
                }

                const res = await postData("/set_due_date", {
                    borrow_id: b.id,
                    due_date: input.value
                });

                if (!res.ok) {
                    alert(res.data.error);
                    return;
                }

                loadBorrows();
            };

            div.appendChild(input);
            div.appendChild(btn);
        }

        box.appendChild(div);
    });
}


// ------------------- ADD BOOK -------------------
async function addBook() {
    const title = document.getElementById("b_title").value.trim();
    const author = document.getElementById("b_author").value.trim();
    const total = parseInt(document.getElementById("b_total").value || "1");

    if (!title) {
        alert("Enter book title");
        return;
    }

    const res = await postData("/books", { title, author, total });

    if (!res.ok) {
        alert(res.data.error || "Failed to add book");
        return;
    }

    alert("Book added!");

    // clear inputs
    document.getElementById("b_title").value = "";
    document.getElementById("b_author").value = "";
    document.getElementById("b_total").value = "";

    loadBooks();
}


// ------------------- DELETE BOOK -------------------
async function deleteBook(id) {
    if (!confirm("Are you sure you want to delete this book?")) return;

    const res = await postData("/delete_book", { book_id: id });

    if (!res.ok) {
        alert(res.data.error || "Failed to delete");
        return;
    }

    alert("Book deleted successfully!");

    loadBooks();
}


// ------------------- LOAD ALL BOOKS -------------------
async function loadBooks() {
    const { ok, data } = await getData('/books');
    const box = document.getElementById('books');
    box.innerHTML = "";

    if (!ok || data.books.length === 0) {
        box.innerHTML = "<div class='item'>No books available.</div>";
        return;
    }

    data.books.forEach(b => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${b.title}</b><br>
            Author: ${b.author || "Unknown"}<br>
            Total Copies: ${b.total}<br>
            Available: ${b.available}<br><br>
        `;

        // DELETE BUTTON
        const del = document.createElement("button");
        del.style.background = "#e74c3c";
        del.innerText = "Delete Book";

        del.onclick = () => deleteBook(b.id);

        div.appendChild(del);

        box.appendChild(div);
    });
}


// ------------------- AUTO LOAD EVERYTHING -------------------
document.addEventListener("DOMContentLoaded", () => {
    loadRequests();
    loadBorrows();
    loadBooks();
});
