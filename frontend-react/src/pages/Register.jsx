function Register() {
    return (
        <main className="main-content">
            <h1>Create Account</h1>
            <form>
                <input type="text" placeholder="Full Name" required />
                <input type="email" placeholder="Email" required />
                <input type="password" placeholder="Password" required />
                <button type="submit">Register</button>
            </form>
        </main>
    );
}

export default Register;