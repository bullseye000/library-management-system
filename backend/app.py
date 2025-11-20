# backend/app.py
from flask import Flask, request, jsonify, g
from flask_cors import CORS
import sqlite3
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, date

DATABASE = 'database.db'

app = Flask(__name__, static_folder="../frontend", static_url_path="/")
CORS(app)


def get_db():
    db = getattr(g, '_database', None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db


@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, '_database', None)
    if db is not None:
        db.close()


def init_db():
    db = get_db()
    cur = db.cursor()
    cur.executescript('''
    CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS librarians (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS faculty (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        department TEXT
    );

    CREATE TABLE IF NOT EXISTS books (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        author TEXT,
        total INTEGER DEFAULT 1,
        available INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS borrow_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        book_id INTEGER NOT NULL,
        request_date TEXT NOT NULL,
        status TEXT DEFAULT 'Pending',
        FOREIGN KEY(student_id) REFERENCES students(id),
        FOREIGN KEY(book_id) REFERENCES books(id)
    );

    CREATE TABLE IF NOT EXISTS borrows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        student_id INTEGER NOT NULL,
        book_id INTEGER NOT NULL,
        approve_date TEXT,
        due_date TEXT,
        return_date TEXT,
        status TEXT DEFAULT 'Borrowed',
        FOREIGN KEY(student_id) REFERENCES students(id),
        FOREIGN KEY(book_id) REFERENCES books(id)
    );

    CREATE TABLE IF NOT EXISTS fines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        borrow_id INTEGER NOT NULL,
        fine_amount REAL NOT NULL,
        status TEXT DEFAULT 'Unpaid',
        calculated_date TEXT,
        FOREIGN KEY(borrow_id) REFERENCES borrows(id)
    );
    ''')
    db.commit()


# Init DB
with app.app_context():
    init_db()


# Helper
def query_db(query, args=(), one=False):
    cur = get_db().execute(query, args)
    rv = cur.fetchall()
    cur.close()
    return (rv[0] if rv else None) if one else rv


# Register
@app.route('/register', methods=['POST'])
def register():
    data = request.json or {}
    role = data.get('role')
    name = data.get('name')
    email = data.get('email')
    password = data.get('password')
    department = data.get('department', '')
    if not all([role, name, email, password]):
        return jsonify({'error': 'Missing fields'}), 400
    hashed = generate_password_hash(password)
    db = get_db()
    cur = db.cursor()
    try:
        if role == 'student':
            cur.execute('INSERT INTO students (name,email,password) VALUES (?,?,?)', (name, email, hashed))
        elif role == 'librarian':
            cur.execute('INSERT INTO librarians (name,email,password) VALUES (?,?,?)', (name, email, hashed))
        elif role == 'faculty':
            cur.execute('INSERT INTO faculty (name,email,password,department) VALUES (?,?,?,?)', (name, email, hashed, department))
        else:
            return jsonify({'error': 'Invalid role'}), 400
        db.commit()
        return jsonify({'message': 'Registered'}), 201
    except sqlite3.IntegrityError:
        return jsonify({'error': 'Email already exists'}), 400


# Login
@app.route('/login', methods=['POST'])
def login():
    data = request.json or {}
    role = data.get('role')
    email = data.get('email')
    password = data.get('password')
    if not all([role, email, password]):
        return jsonify({'error': 'Missing fields'}), 400
    if role == 'student':
        table = 'students'
    elif role == 'librarian':
        table = 'librarians'
    elif role == 'faculty':
        table = 'faculty'
    else:
        return jsonify({'error': 'Invalid role'}), 400
    row = query_db(f'SELECT * FROM {table} WHERE email=?', [email], one=True)
    if not row:
        return jsonify({'error': 'Invalid credentials'}), 401
    if check_password_hash(row['password'], password):
        user = dict(row)
        user.pop('password', None)
        user['role'] = role
        return jsonify({'message': 'Logged in', 'user': user}), 200
    return jsonify({'error': 'Invalid credentials'}), 401


# Books
@app.route('/books', methods=['GET', 'POST'])
def books():
    db = get_db()
    cur = db.cursor()
    if request.method == 'POST':
        data = request.json or {}
        title = data.get('title')
        author = data.get('author')
        try:
            total = int(data.get('total', 1))
        except Exception:
            total = 1
        if not title:
            return jsonify({'error': 'Missing title'}), 400
        cur.execute('INSERT INTO books (title,author,total,available) VALUES (?,?,?,?)', (title, author, total, total))
        db.commit()
        return jsonify({'message': 'Book added'}), 201
    else:
        rows = query_db('SELECT * FROM books')
        books = [dict(r) for r in rows]
        return jsonify({'books': books})


# Request book
@app.route('/request_book', methods=['POST'])
def request_book():
    data = request.json or {}
    student_id = data.get('student_id')
    book_id = data.get('book_id')
    if not all([student_id, book_id]):
        return jsonify({'error': 'Missing fields'}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute('INSERT INTO borrow_requests (student_id, book_id, request_date) VALUES (?,?,?)', (student_id, book_id, datetime.utcnow().isoformat()))
    db.commit()
    return jsonify({'message': 'Requested'}), 201


# View requests
@app.route('/requests', methods=['GET'])
def view_requests():
    rows = query_db('SELECT br.id, br.student_id, s.name as student_name, br.book_id, b.title as book_title, br.request_date, br.status FROM borrow_requests br JOIN students s ON br.student_id=s.id JOIN books b ON br.book_id=b.id ORDER BY br.request_date DESC')
    data = [dict(r) for r in rows]
    return jsonify({'requests': data})


# Approve/Ignore
@app.route('/approve_request', methods=['POST'])
def approve_request():
    data = request.json or {}
    req_id = data.get('request_id')
    action = data.get('action')
    if action not in ('Approve', 'Ignore'):
        return jsonify({'error': 'Invalid action'}), 400
    db = get_db()
    cur = db.cursor()
    req = query_db('SELECT * FROM borrow_requests WHERE id=?', [req_id], one=True)
    if not req:
        return jsonify({'error': 'Request not found'}), 404
    if action == 'Ignore':
        cur.execute('UPDATE borrow_requests SET status=? WHERE id=?', ('Ignored', req_id))
        db.commit()
        return jsonify({'message': 'Ignored'}), 200
    book = query_db('SELECT * FROM books WHERE id=?', [req['book_id']], one=True)
    if not book or book['available'] <= 0:
        return jsonify({'error': 'Book not available'}), 400
    cur.execute('UPDATE books SET available = available - 1 WHERE id=?', (req['book_id'],))
    cur.execute('UPDATE borrow_requests SET status=? WHERE id=?', ('Approved', req_id))
    cur.execute('INSERT INTO borrows (student_id, book_id, approve_date, status) VALUES (?,?,?,?)', (req['student_id'], req['book_id'], datetime.utcnow().date().isoformat(), 'Borrowed'))
    db.commit()
    return jsonify({'message': 'Approved'}), 200


# Set due date
@app.route('/set_due_date', methods=['POST'])
def set_due_date():
    data = request.json or {}
    borrow_id = data.get('borrow_id')
    due_date = data.get('due_date')
    if not all([borrow_id, due_date]):
        return jsonify({'error': 'Missing fields'}), 400
    try:
        datetime.strptime(due_date, '%Y-%m-%d')
    except Exception:
        return jsonify({'error': 'Invalid date format. Use YYYY-MM-DD'}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute('UPDATE borrows SET due_date=? WHERE id=?', (due_date, borrow_id))
    db.commit()
    return jsonify({'message': 'Due date set'}), 200


# My borrows
@app.route('/my_borrows/<int:student_id>', methods=['GET'])
def my_borrows(student_id):
    rows = query_db('SELECT br.id, br.book_id, b.title, br.approve_date, br.due_date, br.return_date, br.status FROM borrows br JOIN books b ON br.book_id=b.id WHERE br.student_id=?', [student_id])
    return jsonify({'borrows': [dict(r) for r in rows]})


# All borrows
@app.route('/borrows', methods=['GET'])
def all_borrows():
    rows = query_db('SELECT br.id, br.student_id, s.name as student_name, br.book_id, b.title as book_title, br.approve_date, br.due_date, br.return_date, br.status FROM borrows br JOIN books b ON br.book_id=b.id JOIN students s ON br.student_id=s.id ORDER BY br.approve_date DESC')
    return jsonify({'borrows': [dict(r) for r in rows]})


# Return book
@app.route('/return_book', methods=['POST'])
def return_book():
    data = request.json or {}
    borrow_id = data.get('borrow_id')
    if not borrow_id:
        return jsonify({'error': 'Missing borrow_id'}), 400
    db = get_db()
    cur = db.cursor()
    borrow = query_db('SELECT * FROM borrows WHERE id=?', [borrow_id], one=True)
    if not borrow:
        return jsonify({'error': 'Borrow not found'}), 404
    if borrow['status'] == 'Returned':
        return jsonify({'error': 'Already returned'}), 400
    today = date.today()
    return_date = today.isoformat()
    cur.execute('UPDATE borrows SET return_date=?, status=? WHERE id=?', (return_date, 'Returned', borrow_id))
    cur.execute('UPDATE books SET available = available + 1 WHERE id=?', (borrow['book_id'],))
    fine_amount = 0.0
    if borrow['due_date']:
        try:
            due = datetime.strptime(borrow['due_date'], '%Y-%m-%d').date()
            if today > due:
                days = (today - due).days
                fine_amount = days * 10.0
        except Exception:
            pass
    if fine_amount > 0:
        cur.execute('INSERT INTO fines (borrow_id, fine_amount, status, calculated_date) VALUES (?,?,?,?)', (borrow_id, fine_amount, 'Unpaid', datetime.utcnow().isoformat()))
    db.commit()
    return jsonify({'message': 'Returned', 'fine': fine_amount}), 200

@app.route("/delete_book", methods=["POST"])
def delete_book():
    data = request.get_json()
    book_id = data.get("book_id")

    conn = get_db()
    cur = conn.cursor()

    # Check if book exists
    cur.execute("SELECT id FROM books WHERE id = ?", (book_id,))
    if cur.fetchone() is None:
        return jsonify({"error": "Book not found"}), 404

    # Delete book only if not borrowed currently
    cur.execute("SELECT COUNT(*) AS c FROM borrows WHERE book_id = ? AND status = 'Borrowed'", (book_id,))
    row = cur.fetchone()

    if row["c"] > 0:
        return jsonify({"error": "Cannot delete a book that is currently borrowed"}), 400

    # Delete book
    cur.execute("DELETE FROM books WHERE id = ?", (book_id,))
    conn.commit()

    return jsonify({"message": "Book deleted successfully"}), 200



# My fines
@app.route('/my_fines/<int:student_id>', methods=['GET'])
def my_fines(student_id):
    rows = query_db('SELECT f.id, f.borrow_id, f.fine_amount, f.status, f.calculated_date, br.book_id, b.title FROM fines f JOIN borrows br ON f.borrow_id=br.id JOIN books b ON br.book_id=b.id WHERE br.student_id=?', [student_id])
    return jsonify({'fines': [dict(r) for r in rows]})


# Pay fine
@app.route('/pay_fine', methods=['POST'])
def pay_fine():
    data = request.json or {}
    fine_id = data.get('fine_id')
    if not fine_id:
        return jsonify({'error': 'Missing fine_id'}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute('UPDATE fines SET status=? WHERE id=?', ('Paid', fine_id))
    db.commit()
    return jsonify({'message': 'Fine marked as paid'})


if __name__ == '__main__':
    app.run(debug=True)
