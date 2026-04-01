/* eslint-disable */
// Tdarr_Plugin_Master_A1000_Hybrid_V2.js
// Version 2.1: Unbound CQ + Quad-Scan Auto-Crop + Dynamic Cutoffs

const details = () => {
  return {
    id: 'Tdarr_Plugin_Master_A1000_Hybrid',
    Stage: 'Pre-processing',
    Name: 'Master A1000 HEVC Flow',
    Type: 'Video',
    Operation: 'Transcode',
    Description: `The Ultimate A1000 HEVC Transcoder.
    1. Unbound CQ: Uses -b:v 0 to let Constant Quality drive the encode for absolute transparency.
    2. Dynamic Cutoffs: Skips files based on strict, resolution-specific bitrate thresholds.
    3. HDR Ops: Passthrough, Tone Mapping, and Upscaling preserved.
    4. Ampere Optimized: Enables B-Frames, B-Ref mode, and Temporal AQ for ultimate efficiency.
    5. Auto-Crop: Built-in Quad-Scan with IMAX/VAR protection.`,
    Version: '2.1',
    Tags: 'pre-processing,ffmpeg,video only,nvenc h265,master,ampere,a1000',

    Inputs: [
      {
        name: 'cutoff_sd',
        type: 'string',
        defaultValue: '1000',
        inputUI: { type: 'text' },
        tooltip: `Skip SD files smaller than this kbps.
        \\nRecommended: 1000 (Protects old DVD rips from artifacting).`
      },
      {
        name: 'cutoff_720p',
        type: 'string',
        defaultValue: '2000',
        inputUI: { type: 'text' },
        tooltip: `Skip 720p files smaller than this kbps.
        \\nRecommended: 2000 (Prevents low-quality TV captures from degrading further).`
      },
      {
        name: 'cutoff_1080p',
        type: 'string',
        defaultValue: '5000',
        inputUI: { type: 'text' },
        tooltip: `Skip 1080p files smaller than this kbps.
        \\nRecommended: 5000 (Protects standard Web-Rips while targeting heavy Blu-ray remuxes).`
      },
      {
        name: 'cutoff_4k',
        type: 'string',
        defaultValue: '12000',
        inputUI: { type: 'text' },
        tooltip: `Skip 4K files smaller than this kbps.
        \\nRecommended: 12000 (HEVC shines at 4K, but data-starved 4K H.264 looks terrible if re-compressed).`
      },
      {
        name: 'convert_hdr_to_sdr',
        type: 'boolean',
        defaultValue: false,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `HDR to SDR Tone Mapping (Downscaling).
        \\n- False (Default): Preserves HDR metadata. Best for modern 4K HDR TVs.
        \\n- True: Converts HDR colors to standard SDR (Rec.709). Use this if you have old TVs that look "washed out" when playing HDR content.`
      },
      {
        name: 'convert_sdr_to_hdr',
        type: 'boolean',
        defaultValue: false,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `SDR to HDR Upscaling (Inverse Tone Mapping).
        \\n- False (Default): Standard processing.
        \\n- True: EXPANDS standard video to HDR10 (Rec.2020).
        \\nWARNING: This is "Fake HDR". It forces the file into a 10-bit HDR container. Good for testing or forcing a TV into HDR mode, but experimental.`
      },
      {
        name: 'enable_10bit',
        type: 'boolean',
        defaultValue: true,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `The Color Depth Toggle.
        \\n- False (8-bit): Standard. Compatible with everything.
        \\n- True (10-bit): Uses 1 billion colors. Prevents "Banding" (ugly lines in gradients like skies or dark rooms).
        \\nRecommended: True for 4K. False for SD/720p (compatibility).
        \\n(Note: If HDR is detected/enabled, this is automatically forced to True).`
      },
      {
        name: 'enable_spatial_aq',
        type: 'boolean',
        defaultValue: false,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `Spatial Adaptive Quantization (The "Smart Texture" analyzer).
        \\nIt drops quality in complex textures (grass/gravel) where you won't notice, and boosts quality on flat surfaces (walls/faces).
        \\nRecommended: True (A1000 handles this easily).`
      },
      {
        name: 'enable_temporal_aq',
        type: 'boolean',
        defaultValue: false,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `Temporal Adaptive Quantization. Excellent for static scenes.`
      },
      {
        name: 'preset',
        type: 'string',
        defaultValue: 'Slowest',
        inputUI: {
          type: 'dropdown',
          options: [
            'Slowest',
            'Slower',
            'Slow',
            'Medium',
            'Fast',
            'Faster',
            'Fastest',
          ],
        },
        tooltip: `NVENC Speed vs Quality Selection:
        \\n- Slowest (P7): Best Quality. Recommended for archiving.
        \\n- Slower  (P6): Better Quality.
        \\n- Slow    (P5): Good Quality. Better than 'Medium'.
        \\n- Medium  (P4): Balanced (Default).
        \\n- Fast    (P3): Speed focus.
        \\n- Faster  (P2): Higher speed.
        \\n- Fastest (P1): Low latency/High speed (Lowest Quality).`
      },
      {
        name: 'enable_autocrop',
        type: 'boolean',
        defaultValue: false,
        inputUI: { type: 'dropdown', options: ['false', 'true'] },
        tooltip: `Dynamically detect and remove black bars to save bitrate.
        \\n- True: Runs a rigorous 4-point scan across the file to safely crop black bars.
        \\n- False: Leaves resolution untouched.
        \\nWARNING: The Quad-Scan will automatically abort if a Variable Aspect Ratio (IMAX) is detected.`
      },
      {
        name: 'cq_sd',
        type: 'string',
        defaultValue: '20',
        inputUI: {
          type: 'text',
        },
        tooltip: `CQ Target for SD (480p/576p).
        \\nLow pixel count means we need Higher Quality (Lower CQ number) to avoid blockiness.
        \\nRecommended: 20-22.`
      },
      {
        name: 'cq_720p',
        type: 'string',
        defaultValue: '22',
        inputUI: {
          type: 'text',
        },
        tooltip: `CQ Target for 720p.
        \\nRecommended: 22-24.`
      },
      {
        name: 'cq_1080p',
        type: 'string',
        defaultValue: '22',
        inputUI: {
          type: 'text',
        },
        tooltip: `CQ Target for 1080p.
        \\n26 is the industry sweet spot for 1080p HEVC.
        \\nRecommended: 25-27.`
      },
      {
        name: 'cq_4k',
        type: 'string',
        defaultValue: '24',
        inputUI: {
          type: 'text',
        },
        tooltip: `CQ Target for 4K.
        \\nHigh pixel count allows for more compression (Higher CQ number) without visible loss.
        \\nRecommended: 26-30.`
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

    // --- 1. PRE-CHECKS ---
    if (file.fileMedium !== 'video') {
        response.infoLog += '☒ File is not a video. Skipping.\n';
        return response;
    }

    var videoStream = file.ffProbeData.streams.find(stream => stream.codec_type === 'video');
    if (!videoStream) {
         response.infoLog += '☒ No video stream found. Skipping.\n';
         return response;
    }
    
    if (videoStream.codec_name === 'hevc') {
        response.infoLog += '☑ File is already HEVC (H.265). Skipping.\n';
        return response;
    }

    // --- 2. DETERMINE RESOLUTION (Moved up to enable dynamic cutoffs) ---
    var res = file.video_resolution;
    var width = videoStream.width; 
    
    if (!res) {
        if (width >= 3800) res = '4KUHD';
        else if (width >= 1900) res = '1080p';
        else if (width >= 1200) res = '720p';
        else res = '480p';
    }

    // --- 3. BITRATE ESTIMATION ---
    var videoBitrateEstimate = 0;
    
    // Priority 1: Check if the video stream explicitly states its bitrate
    if (videoStream.bit_rate && !isNaN(videoStream.bit_rate)) {
        videoBitrateEstimate = parseInt(videoStream.bit_rate) / 1000;
        response.infoLog += `ℹ Precision Bitrate: Using direct video stream metadata (${Math.floor(videoBitrateEstimate)}kbps).\n`;
    } 
    else {
        // Priority 2: Calculate from File - Audio
        var duration = file.duration || parseFloat(file.ffProbeData.format.duration);
        
        var fileBitrate = 0;
        if (file.bit_rate && !isNaN(file.bit_rate)) {
            fileBitrate = parseInt(file.bit_rate) / 1000; 
        } else if (file.ffProbeData.format && file.ffProbeData.format.bit_rate && !isNaN(file.ffProbeData.format.bit_rate)) {
            fileBitrate = parseInt(file.ffProbeData.format.bit_rate) / 1000;
        } else if (duration > 0) {
            fileBitrate = Math.floor((file.file_size * 8) / (duration * 1000));
        }
        
        var audioBitrate = 0;
        if (file.ffProbeData.streams) {
            file.ffProbeData.streams.forEach(stream => {
                if (stream.codec_type === 'audio' && stream.bit_rate && !isNaN(stream.bit_rate)) {
                    audioBitrate += parseInt(stream.bit_rate) / 1000;
                }
            });
        }

        if (fileBitrate > 0) {
            if (audioBitrate > 0 && audioBitrate < fileBitrate) {
                videoBitrateEstimate = fileBitrate - audioBitrate;
                response.infoLog += `ℹ Bitrate Calc: Total ${Math.floor(fileBitrate)}k - Audio ${Math.floor(audioBitrate)}k = Video ${Math.floor(videoBitrateEstimate)}k\n`;
            } else {
                videoBitrateEstimate = fileBitrate * 0.85; 
                response.infoLog += `ℹ Bitrate Calc: No audio/video metadata. Estimating Video as 85% of Total (${Math.floor(videoBitrateEstimate)}k)\n`;
            }
        }
    }

    if (videoBitrateEstimate <= 0) {
        response.infoLog += '☒ Critical Error: Could not determine video bitrate. Skipping safely.\n';
        return response;
    }
    
    // --- 4. RESOLUTION-SPECIFIC CUTOFF CHECKS ---
    var cutoff = 5000; 
    if (res === '4KUHD' || res === '4K' || width >= 3800) cutoff = parseInt(inputs.cutoff_4k);
    else if (res === '1080p' || (width >= 1900 && width < 3800)) cutoff = parseInt(inputs.cutoff_1080p);
    else if (res === '720p' || (width >= 1200 && width < 1900)) cutoff = parseInt(inputs.cutoff_720p);
    else cutoff = parseInt(inputs.cutoff_sd);

    if (videoBitrateEstimate < cutoff) {
        response.infoLog += `☒ Video bitrate (${Math.floor(videoBitrateEstimate)}k) is below the ${res} cutoff of ${cutoff}k. Skipping.\n`;
        return response;
    }

    var maxBitrate = Math.floor(videoBitrateEstimate); 
    var bufSize = Math.floor(maxBitrate * 2);

    // --- 5. DETERMINE CQ ---
    var cqValue = inputs.cq_1080p; 
    if (res === '4KUHD' || res === '4K' || width >= 3800) cqValue = inputs.cq_4k;
    else if (res === '1080p' || (width >= 1900 && width < 3800)) cqValue = inputs.cq_1080p;
    else if (res === '720p' || (width >= 1200 && width < 1900)) cqValue = inputs.cq_720p;
    else cqValue = inputs.cq_sd;
    
    response.infoLog += `ℹ Resolution: ${res} | Width: ${width}px -> Using CQ: ${cqValue}\n`;

    // --- 6. COLOR SPACE & EMBEDDED AUTO-CROP (FILTER CHAIN) ---
    var extraArguments = "";
    var isHDR = false;
    var videoFilters = []; 

    var doAutoCrop = (inputs.enable_autocrop === true || inputs.enable_autocrop === 'true');

    if (doAutoCrop) {
        try {
            const { execSync } = require('child_process');
            var duration = file.duration || parseFloat(file.ffProbeData.format.duration);
            
            // Only attempt quad-scan if the video is longer than 2 minutes
            if (duration && !isNaN(duration) && duration > 120) {
                // Determine our 4 scan points
                const scanPoints = [0.20, 0.40, 0.60, 0.80];
                let cropResults = [];
                let validScans = 0;

                response.infoLog += `ℹ Auto-Crop: Initiating QUAD-SCAN (20%, 40%, 60%, 80%) for VAR safety...\n`;

                for (let i = 0; i < scanPoints.length; i++) {
                    let scanTime = Math.floor(duration * scanPoints[i]);
                    let cmd = `ffmpeg -ss ${scanTime} -i "${file.file}" -vframes 120 -vf cropdetect -f null - 2>&1`;
                    try {
                        let out = execSync(cmd, { encoding: 'utf8', stdio: 'pipe' });
                        let matches = out.match(/crop=\d+:\d+:\d+:\d+/g);
                        if (matches && matches.length > 0) {
                            cropResults.push(matches[matches.length - 1]);
                            validScans++;
                        } else {
                            cropResults.push(null);
                        }
                    } catch(e) {
                        cropResults.push(null);
                    }
                }

                if (validScans === 4) {
                    // Extract all 4 arrays of numbers: [Width, Height, X-Offset, Y-Offset]
                    let parsedCrops = cropResults.map(c => c.split('=')[1].split(':').map(Number));
                    let heights = parsedCrops.map(p => p[1]);
                    let widths = parsedCrops.map(p => p[0]);

                    // Calculate the maximum variance across all 4 scans
                    let maxH = Math.max(...heights);
                    let minH = Math.min(...heights);
                    let maxW = Math.max(...widths);
                    let minW = Math.min(...widths);

                    let heightDiff = maxH - minH;
                    let widthDiff = maxW - minW;

                    if (heightDiff <= 16 && widthDiff <= 16) {
                        // FUZZY MATCH SUCCESS ACROSS ALL 4 POINTS
                        // Pick the crop with the maximum height (maxH) to ensure we don't cut picture
                        let safeCropIndex = heights.indexOf(maxH);
                        let safeCrop = cropResults[safeCropIndex];

                        if (parsedCrops[safeCropIndex][0] < videoStream.width || parsedCrops[safeCropIndex][1] < videoStream.height) {
                            videoFilters.push(safeCrop);
                            response.infoLog += `☑ Auto-Crop: QUAD-SCAN MATCHED! (Max Variance: ${heightDiff}px). Applying safest box: ${safeCrop}.\n`;
                        } else {
                            response.infoLog += `ℹ Auto-Crop: Video is already full frame. No crop needed.\n`;
                        }
                    } else {
                        // THE VAR / IMAX SAFETY NET TRIGGERED
                        response.infoLog += `⚠ Auto-Crop: MASSIVE MISMATCH DETECTED! (Max Height Variance: ${heightDiff}px).\n`;
                        response.infoLog += `   [20%: ${cropResults[0]} | 40%: ${cropResults[1]} | 60%: ${cropResults[2]} | 80%: ${cropResults[3]}]\n`;
                        response.infoLog += `⚠ Auto-Crop: This confirms a Variable Aspect Ratio (e.g., IMAX) or mixed media. Aborting crop to protect footage.\n`;
                    }
                } else {
                    response.infoLog += `⚠ Auto-Crop: Failed to detect boundaries on one or more scan points. Aborting crop.\n`;
                }
            } else {
                response.infoLog += `ℹ Auto-Crop: Video is too short for Quad-Scan. Skipping crop.\n`;
            }
        } catch (err) {
            response.infoLog += `⚠ Auto-Crop Error: FFmpeg scan failed. Proceeding safely without crop.\n`;
        }
    } else {
        response.infoLog += `ℹ Auto-Crop: Disabled in plugin settings.\n`;
    }

    // --- COLOR SPACE OPS ---
    if (videoStream.color_transfer === 'smpte2084' || videoStream.color_transfer === 'arib-std-b67') {
        isHDR = true;
    }

    if (isHDR) {
        if (inputs.convert_hdr_to_sdr === true || inputs.convert_hdr_to_sdr === 'true') {
            videoFilters.push(`colorspace=all=bt709:trc=bt709:format=yuv420p`);
            extraArguments += ` -pix_fmt yuv420p`;
            response.infoLog += `ℹ HDR Detected. Tone Mapping enabled (HDR -> SDR).\n`;
        } else {
            if (videoStream.color_transfer === 'smpte2084') {
                extraArguments += ` -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc`;
            } else {
                extraArguments += ` -color_primaries bt2020 -color_trc arib-std-b67 -colorspace bt2020nc`;
            }
            extraArguments += ` -pix_fmt p010le`;
            response.infoLog += `ℹ HDR Detected. Preserving HDR10/HLG metadata.\n`;
        }
    } else {
        if (inputs.convert_sdr_to_hdr === true || inputs.convert_sdr_to_hdr === 'true') {
            videoFilters.push(`colorspace=all=bt2020:trc=smpte2084:format=p010`);
            extraArguments += ` -color_primaries bt2020 -color_trc smpte2084 -colorspace bt2020nc -pix_fmt p010le`;
            response.infoLog += `ℹ SDR Detected. Upscaling to HDR enabled.\n`;
        } else {
            var use10Bit = (inputs.enable_10bit === true || inputs.enable_10bit === 'true');
            var pixelFormat = use10Bit ? "-pix_fmt p010le" : "-pix_fmt yuv420p";
            extraArguments += ` ${pixelFormat}`;
        }
    }

    // Compile the filter chain safely
    if (videoFilters.length > 0) {
        extraArguments += ` -vf ${videoFilters.join(',')}`;
    }

    // --- 7. A1000 AMPERE OPTIMIZATIONS ---
    var useSpatialAQ = (inputs.enable_spatial_aq === true || inputs.enable_spatial_aq === 'true');
    var spatialSettings = useSpatialAQ ? "-spatial_aq 1" : "";
    
    var useTemporalAQ = (inputs.enable_temporal_aq === true || inputs.enable_temporal_aq === 'true');
    var temporalSettings = useTemporalAQ ? "-temporal-aq 1" : "";
    
    // Core Ampere Power: B-Frames + Reference Mode + High Lookahead
    var ampereArgs = "-bf 3 -b_ref_mode middle -rc-lookahead 32 -nonref_p 1 -g 600";

    var presetMap = {
        'Slowest': 'p7',
        'Slower': 'p6',
        'Slow': 'p5',
        'Medium': 'p4',
        'Fast': 'p3',
        'Faster': 'p2',
        'Fastest': 'p1'
    };
    var actualPreset = presetMap[inputs.preset] || 'p6';

    // --- 8. FINAL COMMAND BUILD (UNBOUND CQ) ---
    response.preset = `-hwaccel cuda, -map 0 -c:a copy -c:s copy ` + 
                      `-c:v hevc_nvenc ` +
                      `-preset ${actualPreset} ` +
                      `-rc vbr ` +              
                      `-cq ${cqValue} ` + 
                      `-b:v 0 ` +                // SET TO 0: Lets CQ drive transparency
                      `-maxrate ${maxBitrate}k ` + // Max ceiling to prevent bloat     
                      `-bufsize ${bufSize}k ` +
                      `${ampereArgs} ` +       
                      `${spatialSettings} ` +
                      `${temporalSettings} ` +
                      `${extraArguments} ` +
                      `-strict_gop 1`;

    response.processFile = true;
    response.infoLog += `☑ A1000 Flow Active. Resolution: ${res} | Unbound CQ: ${cqValue} | Ceiling Maxrate: ${maxBitrate}k\n`;

    return response;
}

module.exports.details = details;
module.exports.plugin = plugin;