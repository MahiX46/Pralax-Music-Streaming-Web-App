function Login() {
    return (
        <main className="main-content">
            <h1>Login</h1>
            <form>
                <input type="email" placeholder="Email" required />
                <input type="password" placeholder="Password" required />
                <button type="submit">Login</button>
            </form>
        </main>
    );
}

export default Login;