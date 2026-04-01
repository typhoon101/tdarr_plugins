/* eslint-disable */
// Tdarr_Plugin_Master_Media_Cleaner.js
// Version 6.0: Audio & Subtitle Smart Stripping + 'Und' Protection

const details = () => {
  return {
    id: 'Tdarr_Plugin_Master_Media_Cleaner_Strict',
    Stage: 'Pre-processing',
    Name: 'Master Media Cleaner (Audio & Subs) Strict Error',
    Type: 'Video',
    Operation: 'Transcode',
    Description: `The Ultimate Audio & Subtitle Cleaner.
    1. Audio Logic: Keeps specified languages + 'und'. Removes duplicates via Tier comparison.
    2. Subtitle Logic: Keeps specified languages + 'und'. Strips the rest.
    3. Video Logic: PASSTHROUGH.
    4. Safety: Skips file if no requested audio languages are present or if already optimized.
	5. Includes strict error protection.`,
    Version: '6.0',
    Tags: 'ffmpeg,audio only,subtitle only,remux,smart',

    Inputs: [
      {
        name: 'languages_to_keep',
        type: 'string',
        defaultValue: 'eng',
        inputUI: {
          type: 'text',
        },
        tooltip: `Comma-separated list of language codes to KEEP for Audio & Subtitles.
        \\nExample: 'eng, jpn'
        \\nAll other languages are removed. 'und' (unknown) is automatically kept by default.`
      },
      {
        name: 'remove_duplicates',
        type: 'string',
        defaultValue: 'true',
        inputUI: {
          type: 'dropdown',
          options: [
            'false',
            'true',
          ],
        },
        tooltip: `Remove lower quality duplicate AUDIO tracks?
        \\n- True: Keeps only the SINGLE best audio track per language.
        \\n- False: Keeps ALL audio tracks that match the languages.
        \\n(Note: Subtitles are not affected by this, all matching subs are kept).`
      },
    ]
  }
}

const plugin = (file, librarySettings, inputs, otherArguments) => {
    
    const lib = require('../methods/lib')();
    inputs = lib.loadDefaultValues(inputs, details);
    
    var response = {
        processFile: false,
        preset: '',
        container: '.mkv',
        handBrakeMode: false,
        FFmpegMode: true,
        reQueueAfter: true,
        infoLog: '',
    }

    // --- 1. PARSE INPUTS ---
    if (!inputs.languages_to_keep) {
        response.infoLog += '☒ No languages specified. Skipping.\n';
        return response;
    }
    const keptLangs = inputs.languages_to_keep.split(',').map(lang => lang.trim().toLowerCase());
    const removeDupes = inputs.remove_duplicates === 'true';

    // --- 2. GATHER STREAMS ---
    var audioStreams = file.ffProbeData.streams.filter(stream => stream.codec_type === 'audio');
    var subtitleStreams = file.ffProbeData.streams.filter(stream => stream.codec_type === 'subtitle');
    
    if (audioStreams.length === 0 && subtitleStreams.length === 0) {
        response.infoLog += '☒ No audio or subtitle streams found. Skipping.\n';
        return response;
    }

    // --- 3. HELPER: AUDIO ESTIMATION LOGIC (TIERS) ---
    const getEstimatedBitrate = (stream) => {
        const codec = stream.codec_name ? stream.codec_name.toLowerCase() : '';
        const profile = stream.profile ? stream.profile.toLowerCase() : '';
        const channels = stream.channels || 2;

        if (codec.includes('truehd') || codec.includes('flac') || codec.includes('alac') || codec.includes('pcm') ||
            (codec.includes('dts') && (profile.includes('ma') || profile.includes('master')))) return 3500000;
        if (codec.includes('dts') && (profile.includes('hra') || profile.includes('high') || profile.includes('resolution'))) return 2500000;
        if (codec.includes('dts')) return 1500000;
        if (codec.includes('eac3')) return 800000;
        if (channels >= 6) return 448000;
        return 192000;
    };

    // --- 4. GROUP AUDIO BY LANGUAGE ---
    var langGroups = {};
    
    audioStreams.forEach(stream => {
        let lang = stream.tags && stream.tags.language ? stream.tags.language.toLowerCase() : 'und';
        
        // Auto-keep 'und' and 'unknown' to protect unlabelled media
        if (keptLangs.includes(lang) || lang === 'und' || lang === 'unknown') {
            if (!langGroups[lang]) langGroups[lang] = [];
            langGroups[lang].push(stream);
        }
    });

    // --- 5. CALCULATE AUDIO SCORES ---
    var finalStreamsToKeep = [];
    var logDetails = "";
    var foundLangs = Object.keys(langGroups);

    if (foundLangs.length === 0 && audioStreams.length > 0) {
        response.infoLog += `☒ Safety Trigger: None of the requested audio languages (${keptLangs.join(',')}) were found. Skipping file to protect audio.\n`;
        return response;
    }

    foundLangs.forEach(lang => {
        let streams = langGroups[lang];
        const allHaveBitrate = streams.every(s => s.bit_rate && !isNaN(s.bit_rate));
        
        let rankedStreams = streams.map(stream => {
            let bitrateScore = allHaveBitrate ? parseInt(stream.bit_rate) : getEstimatedBitrate(stream);
            let method = allHaveBitrate ? "Real" : "Tier Estimate";
            let totalScore = bitrateScore + ((stream.channels || 2) * 10);
            
            return {
                index: stream.index,
                score: totalScore,
                desc: `${stream.codec_name} ${stream.profile || ''} ${Math.floor(bitrateScore / 1000)}k (${method})`
            };
        });

        if (removeDupes) {
            rankedStreams.sort((a, b) => b.score - a.score);
            finalStreamsToKeep.push(rankedStreams[0].index);
            logDetails += `☑ Kept Audio [${lang}]: ${rankedStreams[0].desc}\n`;

            for (let i = 1; i < rankedStreams.length; i++) {
                logDetails += `  ☒ Removed Audio [${lang}]: ${rankedStreams[i].desc}\n`;
            }
        } else {
            rankedStreams.forEach(r => {
                finalStreamsToKeep.push(r.index);
                logDetails += `☑ Kept Audio [${lang}]: ${r.desc}\n`;
            });
        }
    });

    // --- 6. PROCESS SUBTITLES ---
    var finalSubtitlesToKeep = [];
    var subLogDetails = "";
    
    subtitleStreams.forEach(stream => {
        let lang = stream.tags && stream.tags.language ? stream.tags.language.toLowerCase() : 'und';
        let title = stream.tags && stream.tags.title ? stream.tags.title : '';
        let codec = stream.codec_name || 'sub';
        let desc = `${codec} ${title ? '('+title+')' : ''}`.trim();
        
        // Auto-keep 'und' and 'unknown' just like audio
        if (keptLangs.includes(lang) || lang === 'und' || lang === 'unknown') {
            finalSubtitlesToKeep.push(stream.index);
            subLogDetails += `☑ Kept Subtitle [${lang}]: ${desc}\n`;
        } else {
            subLogDetails += `  ☒ Removed Subtitle [${lang}]: ${desc}\n`;
        }
    });

    // --- 7. CHECK PROCESSING (Bug fix applied) ---
    if (finalStreamsToKeep.length === audioStreams.length && finalSubtitlesToKeep.length === subtitleStreams.length) {
        response.infoLog += `☑ File is already fully optimized (Audio & Subs). Skipping.\n`;
        return response;
    }

    // --- 8. BUILD COMMAND ---
    var mapArgs = `-map 0:v -map 0:d? `; // Strip generic s? to allow strict subtitle mapping
    
    finalStreamsToKeep.sort((a, b) => a - b);
    finalStreamsToKeep.forEach(index => { mapArgs += `-map 0:${index} `; });

    finalSubtitlesToKeep.sort((a, b) => a - b);
    finalSubtitlesToKeep.forEach(index => { mapArgs += `-map 0:${index} `; });

    response.preset = `, ${mapArgs} -c copy -xerror -err_detect explode`;
    response.processFile = true;
    response.infoLog += logDetails;
    response.infoLog += subLogDetails;
    response.infoLog += `☑ Video & Global Metadata Preserved.\n`;

    return response;
}

module.exports.details = details;
module.exports.plugin = plugin;