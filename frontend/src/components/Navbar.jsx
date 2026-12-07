import SettingsDropdown from "./SettingsDropdown.jsx";

function Navbar({ brand, children, className = "", showSettings = true }) {
	return (
		<header className={`site-navbar ${className}`.trim()}>
			{brand}
			<div className="site-navbar-actions">
				{showSettings && <SettingsDropdown />}
				{children}
			</div>
		</header>
	);
}

export default Navbar;
