
// ========================================
// SCREEN SHARING APPLICATION
// PeerJS + WebRTC
// ========================================


// HTML ELEMENTS

const myVideo = document.getElementById("my-video");
const theirVideo = document.getElementById("their-video");

const myIdDisplay = document.getElementById("my-id");

const peerInput = document.getElementById("peer-id");

const callBtn = document.getElementById("call-btn");
const stopBtn = document.getElementById("stop-btn");
const copyBtn = document.getElementById("copy-id-btn");

const statusDisplay = document.getElementById("status");


// ========================================
// APPLICATION VARIABLES
// ========================================

let peer = null;
let localStream = null;
let activeCall = null;

let isSharing = false;


// ========================================
// STATUS DISPLAY
// ========================================

function setStatus(message) {
    statusDisplay.textContent = message;
}


// ========================================
// GENERATE 5-DIGIT ID
// ========================================

function generatePeerId() {

    return Math.floor(
        10000 + Math.random() * 90000
    ).toString();

}


// ========================================
// INITIALIZE PEER CONNECTION
// ========================================

function initPeer() {

    setStatus("Generating your 5-digit connection ID...");

    const customId = generatePeerId();

    peer = new Peer(customId, {

        config: {

            iceServers: [

                {
                    urls: "stun:stun.l.google.com:19302"
                }

                // Optional TURN server for restrictive networks.
                // Add your own credentials here.

                /*
                ,
                {
                    urls: "turn:YOUR_TURN_SERVER:3478",
                    username: "YOUR_USERNAME",
                    credential: "YOUR_PASSWORD"
                }
                */

            ]

        }

    });


    // PEER CONNECTION SUCCESSFUL

    peer.on("open", function(id) {

        myIdDisplay.textContent = id;

        callBtn.disabled = false;
        copyBtn.disabled = false;

        setStatus("Ready. Your 5-digit connection ID is " + id);

    });


    // ====================================
    // HANDLE ID COLLISION
    // ====================================

    peer.on("error", function(error) {

        console.error("PeerJS Error:", error);

        if (error.type === "unavailable-id") {

            setStatus("ID already in use. Generating another ID...");

            peer.destroy();

            setTimeout(function() {

                initPeer();

            }, 500);

            return;

        }

        if (error.type === "peer-unavailable") {

            setStatus("Viewer not found. Check the 5-digit ID.");

            return;

        }

        setStatus("Connection error: " + error.type);

    });


    // ====================================
    // RECEIVE INCOMING SCREEN SHARING
    // ====================================

    peer.on("call", function(call) {

        if (activeCall) {

            call.close();

            setStatus("Already connected to another user.");

            return;

        }

        activeCall = call;

        setStatus("Receiving screen sharing...");


        call.on("stream", function(remoteStream) {

            theirVideo.srcObject = remoteStream;

            theirVideo.play().catch(function() {

                setStatus("Click the video to start playback.");

            });

            setStatus("Screen sharing connected.");

        });


        call.on("close", function() {

            if (activeCall === call) {

                activeCall = null;

            }

            theirVideo.srcObject = null;

            setStatus("Screen sharing ended.");

        });


        call.on("error", function(error) {

            console.error(error);

            if (activeCall === call) {

                activeCall = null;

            }

            theirVideo.srcObject = null;

            setStatus("Incoming connection failed.");

        });


        // Viewer does not share their screen

        call.answer();

    });


    // PEER DISCONNECTED

    peer.on("disconnected", function() {

        setStatus("Disconnected from signaling server.");

    });

}


// ========================================
// START SCREEN SHARING
// ========================================

async function startScreenShare() {

    const targetId = peerInput.value.trim();

    if (!/^\d{5}$/.test(targetId)) {

        alert("Please enter a valid 5-digit Peer ID.");

        return;

    }

    if (!peer || !peer.open) {

        alert("Connection is not ready. Please wait.");

        return;

    }

    if (targetId === peer.id) {

        alert("You cannot connect to your own ID.");

        return;

    }

    if (activeCall || isSharing) {

        alert("A sharing session is already active.");

        return;

    }


    try {

        // REQUEST SCREEN CAPTURE

        localStream = await navigator.mediaDevices.getDisplayMedia({

            video: {
                cursor: "always"
            },

            audio: false

        });


        isSharing = true;

        myVideo.srcObject = localStream;

        stopBtn.disabled = false;
        callBtn.disabled = true;

        setStatus("Connecting to viewer...");


        // SEND SCREEN TO VIEWER

        const call = peer.call(targetId, localStream);

        if (!call) {

            stopScreenShare();

            setStatus("Unable to start connection.");

            return;

        }

        activeCall = call;


        // CONNECTION ESTABLISHED

        call.on("stream", function(remoteStream) {

            // No remote stream is required for one-way sharing.

        });


        // CONNECTION CLOSED

        call.on("close", function() {

            if (activeCall === call) {

                activeCall = null;

                stopLocalStream();

                setStatus("Connection closed.");

            }

        });


        // CONNECTION ERROR

        call.on("error", function(error) {

            console.error(error);

            if (activeCall === call) {

                activeCall = null;

            }

            stopLocalStream();

            setStatus("Screen sharing connection failed.");

        });


        // BROWSER STOP-SHARING BUTTON

        localStream.getVideoTracks()[0].onended = function() {

            stopScreenShare();

        };


        setStatus("Screen sharing started.");

    }

    catch (error) {

        console.error(error);

        stopLocalStream();

        setStatus("Screen sharing cancelled or unavailable.");

    }

}


// ========================================
// STOP LOCAL SCREEN STREAM
// ========================================

function stopLocalStream() {

    if (localStream) {

        localStream.getTracks().forEach(function(track) {

            track.onended = null;

            track.stop();

        });

        localStream = null;

    }

    isSharing = false;

    myVideo.srcObject = null;

    stopBtn.disabled = true;

    callBtn.disabled = !peer || !peer.open;

}


// ========================================
// STOP SCREEN SHARING
// ========================================

function stopScreenShare() {

    const call = activeCall;

    activeCall = null;

    if (call) {

        call.close();

    }

    stopLocalStream();

    setStatus("Screen sharing stopped.");

}


// ========================================
// COPY PEER ID
// ========================================

async function copyPeerId() {

    const id = myIdDisplay.textContent;

    if (!/^\d{5}$/.test(id)) {

        return;

    }

    try {

        await navigator.clipboard.writeText(id);

        setStatus("5-digit Peer ID copied successfully.");

    }

    catch (error) {

        alert("Unable to copy ID. Please copy it manually.");

    }

}


// ========================================
// BUTTON EVENTS
// ========================================

callBtn.addEventListener("click", startScreenShare);

stopBtn.addEventListener("click", stopScreenShare);

copyBtn.addEventListener("click", copyPeerId);


// ========================================
// INITIALIZE APPLICATION
// ========================================

window.addEventListener("load", initPeer);


// ========================================
// CLEANUP WHEN PAGE CLOSES
// ========================================

window.addEventListener("beforeunload", function() {

    stopLocalStream();

    if (peer) {

        peer.destroy();

    }

});
