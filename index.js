(function() {
    const interval = setInterval(() => {
        const avatarModal = document.querySelector('#avatar_crop_modal');
        if (!avatarModal) return;

        const img = avatarModal.querySelector('img.cropper-hidden');
        if (!img || !img.cropper) return;

        console.log('[Avatar Free Crop] Cropper найден — снимаем ограничение 1:1');

        const cropper = img.cropper;

        cropper.setAspectRatio(NaN);

        const options = cropper.options;
        options.aspectRatio = NaN;
        options.viewMode = 0;

        console.log('[Avatar Free Crop] Свободное соотношение сторон включено');

        clearInterval(interval);
    }, 500);
})();
