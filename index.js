// Avatar Free Crop — перехват создания Cropper и отключение aspectRatio=1
(function () {
  const LOG_PREFIX = '[Avatar Free Crop]';

  function safeLog(...args) {
    try { console.log(LOG_PREFIX, ...args); } catch(e){}
  }

  // Вставим CSS, который позволит свободную рамку и уберёт закругления/маску
  const css = `
  /* Разрешаем любым образом менять рамку */
  .cropper-container .cropper-view-box,
  .cropper-container .cropper-crop-box {
    border-radius: 0 !important;
    min-width: 0 !important;
    min-height: 0 !important;
    max-width: none !important;
    max-height: none !important;
  }

  /* Убираем затемнённую маску внутри (делаем прозрачной) */
  .cropper-container .cropper-face {
    background-color: transparent !important;
    opacity: 1 !important;
  }

  /* Делаем ручки больше (удобнее для пальца) */
  .cropper-container .cropper-point {
    width: 18px !important;
    height: 18px !important;
    margin-top: -9px !important;
    margin-left: -9px !important;
  }

  /* Позволяем контейнеру не ограничивать размеры */
  .cropper-container {
    max-width: none !important;
    max-height: none !important;
  }
  `;
  const styleEl = document.createElement('style');
  styleEl.type = 'text/css';
  styleEl.appendChild(document.createTextNode(css));
  document.head.appendChild(styleEl);

  // Функция, которая патчит уже существующий экземпляр cropper
  function patchInstanceIfCropper(inst) {
    try {
      if (!inst) return;
      if (typeof inst.setAspectRatio === 'function') {
        inst.setAspectRatio(NaN);
        // Попробуем снять ограничения опций, если они доступны
        if (inst.options) {
          inst.options.aspectRatio = NaN;
          inst.options.viewMode = 0;
          inst.options.minCropBoxWidth = 10;
          inst.options.minCropBoxHeight = 10;
        }
        safeLog('Patched existing Cropper instance');
      }
    } catch (e) {
      console.warn(LOG_PREFIX, 'patchInstance failed', e);
    }
  }

  // Если Cropper уже определён — перехватим его
  function installMonkeyPatch() {
    try {
      if (!window.Cropper) {
        safeLog('Cropper not defined yet — ждём...');
        return false;
      }

      // Сохраним оригинал
      const OrigCropper = window.Cropper;

      // Если уже патчили — ничего не делаем
      if (OrigCropper.__avatar_free_crop_patched) {
        safeLog('Cropper уже запатчен');
        return true;
      }

      // Создаём обёртку-конструктор
      function WrappedCropper(image, options) {
        // Скопируем/инициализируем options
        options = options ? Object.assign({}, options) : {};
        // Принудительно включаем свободное соотношение
        options.aspectRatio = NaN;
        // Убираем строгие режимы показа
        options.viewMode = 0;
        // Снижаем минимумы, чтобы можно было делать узкие/высокие прямоугольники
        options.minCropBoxWidth = options.minCropBoxWidth || 10;
        options.minCropBoxHeight = options.minCropBoxHeight || 10;
        // Создаём оригинальный Cropper
        const inst = new OrigCropper(image, options);

        // Дополнительно патчим экземпляр на всякий случай
        try {
          inst.setAspectRatio && inst.setAspectRatio(NaN);
          if (inst.options) inst.options.aspectRatio = NaN;
        } catch(e){}

        return inst;
      }

      // Копируем статические свойства и прототип
      Object.setPrototypeOf(WrappedCropper, OrigCropper);
      WrappedCropper.prototype = OrigCropper.prototype;
      WrappedCropper.__avatar_free_crop_patched = true;

      // Заменяем глобальный Cropper
      window.Cropper = WrappedCropper;

      // Также если где-то хранятся уже созданные инстансы — попробуем найти и патчить
      try {
        // Находим все <img> с привязанным cropper (Cropper хранит инстанс в img.cropper)
        document.querySelectorAll('img').forEach(img => {
          if (img && img.cropper) {
            patchInstanceIfCropper(img.cropper);
          }
        });
      } catch (e) {}

      safeLog('Установлен WrappedCropper — aspectRatio теперь свободный');
      return true;
    } catch (e) {
      console.error(LOG_PREFIX, 'installMonkeyPatch error', e);
      return false;
    }
  }

  // Попытка поставить патч сразу, иначе подождём пока библиотека загрузится
  let attempts = 0;
  const maxAttempts = 40;
  const patchInterval = setInterval(() => {
    attempts++;
    const ok = installMonkeyPatch();
    if (ok || attempts >= maxAttempts) {
      clearInterval(patchInterval);
      if (!ok) safeLog('Не удалось найти Cropper для патча за отведённое время');
    }
  }, 300);

  // Наблюдатель: если DOM добавляет модальное окно с cropper — патчим его экземпляр
  const observer = new MutationObserver(muts => {
    muts.forEach(m => {
      m.addedNodes && m.addedNodes.forEach(node => {
        try {
          if (!(node instanceof HTMLElement)) return;
          // Если в добавленных нодах есть img, у которого есть cropper — патчим
          node.querySelectorAll && node.querySelectorAll('img').forEach(img => {
            if (img && img.cropper) {
              patchInstanceIfCropper(img.cropper);
            }
          });
          // Инъекция глобального Cropper если вдруг появилась библиотека позже
          if (window.Cropper && !window.Cropper.__avatar_free_crop_patched) {
            installMonkeyPatch();
          }
        } catch (e) {}
      });
    });
  });
  observer.observe(document.documentElement || document.body, { childList: true, subtree: true });

  safeLog('Script loaded — патчим Cropper по возможности.');
})();
