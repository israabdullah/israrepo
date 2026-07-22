function loginWithFacebook() {
    window.location.href = '/auth';
}

function cancelAccess() {
    document.getElementById('popup').innerHTML = `
        <h2> تم رفض الوصول</h2>
        <p>لا يمكنك الدخول بدون الموافقة</p>
    `;
}