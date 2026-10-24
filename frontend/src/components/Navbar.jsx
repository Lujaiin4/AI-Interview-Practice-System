function Navbar({ brand, children, className = "" }) {
	return (
		<header className={`site-navbar ${className}`.trim()}>
			{brand}
			<div className="site-navbar-actions">{children}</div>
		</header>
	);
}

export default Navbar;
