// Applies a saved light or dark choice before the page paints. Without one, the page follows the device.
try{const t=localStorage.getItem('fx-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}
