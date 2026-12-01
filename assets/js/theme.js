/**
 * Konfigurasi Tailwind & Manajemen Tema (Light / Dark)
 */
if (typeof tailwind !== 'undefined') {
    tailwind.config = {
        darkMode: 'class',
        theme: {
            extend: {
                colors: {
                    "surface": "#f8f9ff",
                    "surface-container-lowest": "#ffffff",
                    "surface-container-low": "#eff4ff",
                    "surface-container": "#e5eeff",
                    "on-surface": "#0b1c30",
                    "on-surface-variant": "#45464d",
                    "primary": "#000000",
                    "secondary": "#006c49",
                    "secondary-container": "#6cf8bb",
                    "error": "#ba1a1a",
                    "outline": "#76777d"
                },
                fontFamily: {
                    sans: ['Inter', 'sans-serif'],
                    heading: ['Plus Jakarta Sans', 'sans-serif']
                }
            }
        }
    };
}

// Inisialisasi tema sejak dini agar tidak berkedip
if (localStorage.theme === 'dark' || (!('theme' in localStorage) && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.classList.add('dark');
} else {
    document.documentElement.classList.remove('dark');
}

function toggleTheme() {
    const html = document.documentElement;
    if (html.classList.contains('dark')) {
        html.classList.remove('dark');
        localStorage.theme = 'light';
    } else {
        html.classList.add('dark');
        localStorage.theme = 'dark';
    }
}
