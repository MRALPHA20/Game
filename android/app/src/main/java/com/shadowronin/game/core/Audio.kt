package com.shadowronin.game.core

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import java.util.concurrent.Executors
import kotlin.math.*

/**
 * Procedural audio engine — mirrors the Web Audio API generation from Audio.ts.
 * Uses Android AudioTrack to synthesize PCM waveforms at runtime.
 * No audio files required.
 */
class Audio(private val context: Context) {

    var enabled = true
    private var sfxVolume = 0.7f
    private var bgmVolume = 0.5f

    private val sampleRate = 44100
    private val attrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_GAME)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()

    private var musicThread: Thread? = null
    private var musicRunning = false
    private var currentMood = "menu"
    private val sfxPool = Executors.newFixedThreadPool(4)

    fun init() { /* AudioTrack is created on demand */ }

    fun resume() { }

    fun setVolume(v: Float) { sfxVolume = v.coerceIn(0f, 1f) }
    fun setMusicVolume(v: Float) { bgmVolume = v.coerceIn(0f, 1f) }

    fun play(name: String) {
        if (!enabled) return
        sfxPool.execute { playSfx(name) }
    }

    private fun playSfx(name: String) {
        try {
            val samples = when (name) {
                "slash"       -> synthesizeSlash()
                "heavySlash"  -> synthesizeHeavySlash()
                "hit"         -> synthesizeHit()
                "boom"        -> synthesizeBoom()
                "menuSelect"  -> synthesizeMenuSelect()
                "death"       -> synthesizeDeath()
                "dash"        -> synthesizeDash()
                "block"       -> synthesizeBlock()
                "levelUp"     -> synthesizeLevelUp()
                "coin"        -> synthesizeCoin()
                "gacha"       -> synthesizeGacha()
                "victory"     -> synthesizeVictory()
                "error"       -> synthesizeError()
                "chime"       -> synthesizeChime()
                "special"     -> synthesizeSpecial()
                "whoosh"      -> synthesizeDash()   // alias
                "drain"       -> synthesizeHit()    // alias
                "parry"       -> synthesizeBlock()  // alias
                else          -> return
            } ?: return
            playSamples(samples)
        } catch (e: Exception) { /* ignore */ }
    }

    private fun playSamples(samples: ShortArray) {
        val track = AudioTrack.Builder()
            .setAudioAttributes(attrs)
            .setAudioFormat(AudioFormat.Builder()
                .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                .setSampleRate(sampleRate)
                .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                .build())
            .setBufferSizeInBytes(samples.size * 2)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
        track.write(samples, 0, samples.size)
        track.setVolume(sfxVolume)
        track.play()
        Thread.sleep((samples.size * 1000L / sampleRate) + 50)
        track.release()
    }

    // ── Synthesizers ──────────────────────────────────────────────

    private fun synthesizeSlash(): ShortArray {
        val dur = 0.12f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 25f)
            val osc = sin(2 * PI * 180f * t * (1f - t * 5f)).toFloat()
            val noise = (Math.random().toFloat() * 2f - 1f) * 0.3f
            ((osc * 0.7f + noise) * env * sfxVolume * 16000).toInt().toShort()
        }
    }

    private fun synthesizeHeavySlash(): ShortArray {
        val dur = 0.25f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 15f)
            val osc = sin(2 * PI * 100f * t * (1f - t * 3f)).toFloat()
            val noise = (Math.random().toFloat() * 2f - 1f) * 0.4f
            ((osc * 0.6f + noise * 0.6f) * env * sfxVolume * 18000).toInt().toShort()
        }
    }

    private fun synthesizeHit(): ShortArray {
        val dur = 0.10f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 40f)
            val osc = sin(2 * PI * 80f * exp(-t * 20.0).toFloat() * t).toFloat()
            ((osc + (Math.random().toFloat() * 0.4f - 0.2f)) * env * sfxVolume * 15000).toInt().toShort()
        }
    }

    private fun synthesizeBoom(): ShortArray {
        val dur = 0.35f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 10f)
            val low = sin(2 * PI * 60f * t).toFloat() * 0.7f
            val noise = (Math.random().toFloat() * 2f - 1f) * 0.5f
            ((low + noise) * env * sfxVolume * 20000).toInt().toShort()
        }
    }

    private fun synthesizeMenuSelect(): ShortArray {
        val dur = 0.08f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 30f)
            val osc = sin(2 * PI * 880f * t).toFloat()
            (osc * env * sfxVolume * 10000).toInt().toShort()
        }
    }

    private fun synthesizeDeath(): ShortArray {
        val dur = 0.6f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 5f)
            val freq = 200f * exp(-t * 3.0).toFloat()
            val osc = sin(2 * PI * freq * t).toFloat()
            (osc * env * sfxVolume * 14000).toInt().toShort()
        }
    }

    private fun synthesizeDash(): ShortArray {
        val dur = 0.15f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 20f)
            val freq = 400f + t * 200f
            val osc = sin(2 * PI * freq * t).toFloat()
            (osc * env * sfxVolume * 8000).toInt().toShort()
        }
    }

    private fun synthesizeBlock(): ShortArray {
        val dur = 0.12f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 25f)
            val osc = sin(2 * PI * 600f * t).toFloat()
            val osc2 = sin(2 * PI * 900f * t).toFloat()
            ((osc + osc2) * 0.5f * env * sfxVolume * 8000).toInt().toShort()
        }
    }

    private fun synthesizeLevelUp(): ShortArray {
        val dur = 0.5f; val n = (sampleRate * dur).toInt()
        val notes = floatArrayOf(440f, 550f, 660f, 880f)
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val noteIdx = (t / dur * notes.size).toInt().coerceIn(0, notes.size - 1)
            val env = sin(PI * (t % (dur / notes.size) / (dur / notes.size))).toFloat()
            val osc = sin(2 * PI * notes[noteIdx] * t).toFloat()
            (osc * env * sfxVolume * 10000).toInt().toShort()
        }
    }

    private fun synthesizeCoin(): ShortArray {
        val dur = 0.15f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 15f)
            val osc = sin(2 * PI * 1200f * t).toFloat() + sin(2 * PI * 1800f * t).toFloat()
            (osc * 0.5f * env * sfxVolume * 8000).toInt().toShort()
        }
    }

    private fun synthesizeGacha(): ShortArray {
        val dur = 0.8f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = (1f - t / dur) * sin(PI * t / dur).toFloat()
            val sweep = sin(2 * PI * (200f + t * 600f) * t).toFloat()
            (sweep * env * sfxVolume * 12000).toInt().toShort()
        }
    }

    private fun synthesizeVictory(): ShortArray {
        val dur = 1.2f; val n = (sampleRate * dur).toInt()
        val melody = floatArrayOf(523f, 659f, 784f, 1047f)
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val noteLen = dur / melody.size
            val noteIdx = (t / noteLen).toInt().coerceIn(0, melody.size - 1)
            val noteT = t % noteLen
            val env = sin(PI * noteT / noteLen).toFloat()
            val osc = sin(2 * PI * melody[noteIdx] * t).toFloat()
            (osc * env * sfxVolume * 10000).toInt().toShort()
        }
    }

    private fun synthesizeError(): ShortArray {
        val dur = 0.2f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 10f)
            val osc = sin(2 * PI * 200f * t).toFloat() * (if ((t * 20).toInt() % 2 == 0) 1f else -1f)
            (osc * env * sfxVolume * 12000).toInt().toShort()
        }
    }

    private fun synthesizeChime(): ShortArray {
        val dur = 0.4f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = exp(-t * 8f)
            val osc = sin(2 * PI * 1400f * t).toFloat() * 0.5f +
                      sin(2 * PI * 1750f * t).toFloat() * 0.5f
            (osc * env * sfxVolume * 8000).toInt().toShort()
        }
    }

    private fun synthesizeSpecial(): ShortArray {
        val dur = 0.5f; val n = (sampleRate * dur).toInt()
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val env = if (t < 0.05f) t / 0.05f else exp(-(t - 0.05f) * 5f)
            val freq = 300f + t * 800f  // rising frequency sweep
            val osc = sin(2 * PI * freq * t).toFloat() * 0.6f +
                      sin(2 * PI * freq * 1.5f * t).toFloat() * 0.4f
            (osc * env * sfxVolume * 10000).toInt().toShort()
        }
    }

    // ── Background Music ──────────────────────────────────────────

    fun playMusic(mood: String) {
        if (currentMood == mood && musicRunning) return
        stopMusic()
        currentMood = mood
        musicRunning = true
        musicThread = Thread { musicLoop(mood) }.also { it.isDaemon = true; it.start() }
    }

    fun stopMusic() {
        musicRunning = false
        musicThread?.interrupt()
        musicThread = null
    }

    private fun musicLoop(mood: String) {
        while (musicRunning) {
            try {
                val samples = generateMusicPhrase(mood)
                playSamples(samples)
            } catch (e: InterruptedException) { break }
            catch (e: Exception) { Thread.sleep(1000) }
        }
    }

    private fun generateMusicPhrase(mood: String): ShortArray {
        val dur = 4.0f; val n = (sampleRate * dur).toInt()
        val baseFreq = when (mood) {
            "fight"   -> 110f
            "boss"    -> 80f
            "arena"   -> 130f
            "victory" -> 220f
            else      -> 90f   // menu
        }
        val tempo = when (mood) {
            "fight", "boss" -> 0.5f
            "arena"         -> 0.4f
            else            -> 0.8f
        }
        return ShortArray(n) { i ->
            val t = i.toFloat() / sampleRate
            val beat = sin(2 * PI * t / tempo).toFloat()
            val bass = sin(2 * PI * baseFreq * t).toFloat() * 0.4f
            val mid = sin(2 * PI * baseFreq * 2f * t + beat * 0.1f).toFloat() * 0.2f
            val env = (1f - abs(beat) * 0.2f).coerceIn(0.5f, 1f)
            ((bass + mid) * env * bgmVolume * 6000).toInt().toShort()
        }
    }

    fun destroy() {
        stopMusic()
        sfxPool.shutdownNow()
    }
}
