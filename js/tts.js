/**
 * tts.js — 브라우저 내장 Web Speech API(speechSynthesis) 래퍼 및 언어 자동 감지
 */
(function (root) {
  'use strict';

  let speechToken = 0;
  let activeUtterance = null;
  let activeFinishCallback = null;

  function clearActiveSpeech(canceled, error) {
    const cb = activeFinishCallback;
    activeFinishCallback = null;
    activeUtterance = null;
    if (typeof cb === 'function') {
      cb({ completed: false, canceled: Boolean(canceled), error: error || null });
    }
  }

  function isSupported() {
    return (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.SpeechSynthesisUtterance === 'function'
    );
  }

  function detectLang(text) {
    const str = typeof text === 'string' ? text : '';
    if (/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(str)) {
      return 'ko-KR';
    }
    if (/[\u3040-\u30FF\u31F0-\u31FF]/.test(str)) {
      return 'ja-JP';
    }
    if (/[\u4E00-\u9FFF]/.test(str)) {
      return 'zh-CN';
    }
    return 'en-US';
  }

  function pickVoice(targetLang) {
    if (!isSupported()) return null;
    try {
      const voices = window.speechSynthesis.getVoices();
      if (!Array.isArray(voices) || voices.length === 0) return null;
      const lowerTarget = targetLang.toLowerCase();
      const shortPrefix = lowerTarget.split('-')[0];

      const exact = voices.find(function (v) {
        return v.lang && v.lang.toLowerCase() === lowerTarget;
      });
      if (exact) return exact;

      const prefix = voices.find(function (v) {
        return v.lang && v.lang.toLowerCase().indexOf(shortPrefix) === 0;
      });
      return prefix || null;
    } catch (err) {
      return null;
    }
  }

  function stop() {
    speechToken++;
    clearActiveSpeech(true, 'canceled');
    if (!isSupported()) return;
    try {
      const synth = window.speechSynthesis;
      if (synth.speaking || synth.pending || synth.paused) {
        synth.cancel();
      }
    } catch (err) {
      // 무시
    }
  }

  function speak(text, options) {
    if (!isSupported()) return false;
    const content = typeof text === 'string' ? text.trim() : '';
    if (!content) return false;

    const opts = options || {};
    const langSetting = opts.lang || 'auto';
    const resolvedLang = langSetting === 'auto' ? detectLang(content) : langSetting;
    const rate = typeof opts.rate === 'number' && opts.rate >= 0.5 && opts.rate <= 2.0 ? opts.rate : 1.0;

    stop();

    const myToken = ++speechToken;
    let settled = false;
    function finishOnce(info) {
      if (settled) return;
      settled = true;
      if (typeof opts.onEnd === 'function') opts.onEnd(info);
    }

    try {
      const utterance = new window.SpeechSynthesisUtterance(content);
      utterance.lang = resolvedLang;
      utterance.rate = rate;

      const voice = pickVoice(resolvedLang);
      if (voice) {
        utterance.voice = voice;
      }

      activeUtterance = utterance;
      activeFinishCallback = finishOnce;

      utterance.onstart = function () {
        if (myToken !== speechToken) return;
        if (typeof opts.onStart === 'function') opts.onStart();
      };
      utterance.onend = function () {
        if (myToken !== speechToken) return;
        activeUtterance = null;
        activeFinishCallback = null;
        finishOnce({ completed: true, canceled: false, error: null });
      };
      utterance.onerror = function (evt) {
        if (myToken !== speechToken) return;
        activeUtterance = null;
        activeFinishCallback = null;
        const errType = evt && evt.error ? String(evt.error) : 'error';
        const isCanceled = errType === 'canceled' || errType === 'interrupted';
        finishOnce({ completed: false, canceled: isCanceled, error: errType });
      };

      const synth = window.speechSynthesis;
      if (synth.paused && typeof synth.resume === 'function') {
        synth.resume();
      }
      synth.speak(utterance);
      return true;
    } catch (err) {
      activeUtterance = null;
      activeFinishCallback = null;
      finishOnce({ completed: false, canceled: false, error: 'exception' });
      return false;
    }
  }

  const api = {
    isSupported: isSupported,
    detectLang: detectLang,
    stop: stop,
    speak: speak
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.FlashcardApp = root.FlashcardApp || {};
  root.FlashcardApp.TTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
