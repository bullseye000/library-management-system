// ============================
// STUDENT DASHBOARD FINAL JS
// ============================

document.addEventListener("DOMContentLoaded", () => {
    const user = getUser("student");
    if (!user) {
        alert("Not logged in");
        location.href = "index.html";
        return;
    }

    loadBooks();
    loadMyRequests();
    loadMyBorrows();
    loadMyFines();
});


// LOAD AVAILABLE BOOKS
async function loadBooks() {
    const { ok, data } = await getData("/books");
    const box = document.getElementById("books");
    box.innerHTML = "";

    if (!ok) return;

    data.books.forEach(b => {
        const item = document.createElement("div");
        item.className = "item";

        item.innerHTML = `
            <b>${b.title}</b><br>
            by ${b.author || "Unknown"}<br>
            Available: ${b.available}<br><br>
        `;

        if (b.available > 0) {
            const btn = document.createElement("button");
            btn.innerText = "Request";
            btn.onclick = () => requestBook(b.id);
            item.appendChild(btn);
        }

        box.appendChild(item);
    });
}


// REQUEST BOOK
async function requestBook(book_id) {
    const user = getUser("student");

    const res = await postData("/request_book", {
        student_id: user.id,
        book_id
    });

    alert(res.data.message);
    loadMyRequests();
}


// LOAD MY REQUESTS
async function loadMyRequests() {
    const user = getUser("student");
    const { ok, data } = await getData(`/my_requests/${user.id}`);
    const box = document.getElementById("requests");
    box.innerHTML = "";

    if (!ok || data.requests.length === 0) {
        box.innerHTML = "<div class='item'>No requests</div>";
        return;
    }

    data.requests.forEach(r => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${r.book_title}</b><br>
            Requested: ${r.request_date}<br>
            Status: <b>${r.status}</b>
        `;

        box.appendChild(div);
    });
}


// LOAD BORROWS
async function loadMyBorrows() {
    const user = getUser("student");

    const { ok, data } = await getData(`/my_borrows/${user.id}`);
    const box = document.getElementById("borrows");
    box.innerHTML = "";

    if (!ok || data.borrows.length === 0) {
        box.innerHTML = "<div class='item'>No borrowed books</div>";
        return;
    }

    data.borrows.forEach(b => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${b.title}</b><br>
            Approved: ${b.approve_date}<br>
            Due: ${b.due_date || "Not set"}<br>
            Status: <b>${b.status}</b><br><br>
        `;

        if (b.status === "Borrowed") {
            const btn = document.createElement("button");
            btn.innerText = "Return";
            btn.style.background = "#ff9800";
            btn.onclick = () => returnBook(b.id);
            div.appendChild(btn);
        }

        box.appendChild(div);
    });
}


// RETURN BOOK
async function returnBook(borrow_id) {
    const res = await postData("/return_book", { borrow_id });

    alert("Book returned successfully!");

    loadMyBorrows();
    loadMyFines();
    loadBooks();
}


// LOAD FINES
async function loadMyFines() {
    const user = getUser("student");

    const { ok, data } = await getData(`/my_fines/${user.id}`);
    const box = document.getElementById("fines");
    box.innerHTML = "";

    if (!ok || data.fines.length === 0) {
        box.innerHTML = "<div class='item'>No fines</div>";
        return;
    }

    data.fines.forEach(f => {
        const div = document.createElement("div");
        div.className = "item";

        div.innerHTML = `
            <b>${f.title}</b><br>
            Fine: ₹${f.fine_amount}<br>
            Status: <b>${f.status}</b><br><br>
        `;

        if (f.status === "Unpaid") {
            const pay = document.createElement("button");
            pay.innerText = "Pay Fine";
            pay.onclick = () => payFine(f.id);
            div.appendChild(pay);
        }

        box.appendChild(div);
    });
}


// PAY FINE
async function payFine(fine_id) {
    const res = await postData("/pay_fine", { fine_id });

    alert(res.data.message);
    loadMyFines();
}
