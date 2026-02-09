import mongoose from 'mongoose';

/* =========================
   CORE PATENT / IP SCHEMA
========================= */

const ipSchema = new mongoose.Schema({

    /* ---------- BASIC METADATA ---------- */

    title: { type: String, required: true },

    preambleToDescription: {
        type: String,
        enum: ["Provisional", "Complete"],
        required: true,
    },

    //! Later can be removed
    ipc: {
        class: String,          // e.g. "G06F"
        source: {
            type: String,
            enum: ['APPLICANT', 'EXAMINER', 'AI'],
            default: 'APPLICANT'
        },
        confidence: {
            type: Number,
            validate: {
                validator: function (v) {
                    return this.ipc.source === 'AI' || typeof v === 'number';
                },
                message: 'AI IPC must include confidence'
            }
        }
    },

    inventors: [{
        name: String,
        nationality: String,
        address: String,
    }],

    creator: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },

    reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },

    /* ---------- FILE REFERENCES (RAW PDFs) ---------- */

    abstract: { public_id: String, secure_url: String },
    claims: { public_id: String, secure_url: String },
    description: { public_id: String, secure_url: String },
    diagrams: { public_id: String, secure_url: String },

    /* ---------- BUSINESS / LEGAL WORKFLOW ---------- */

    currentStatus: {
        type: String,
        enum: [
            "submitted",
            "under_review",
            "revision_required",
            "approved",
            "rejected"
        ],
        default: "submitted"
    },

    statusTimeline: [{
        status: String,
        timestamp: { type: Date, default: Date.now },
        comment: String
    }],

    /* =========================
       AI INGESTION PIPELINE
    ========================= */

    //Store all information during ingestion
    ingestion: {
        status: {
            type: String,
            enum: [
                'PENDING',
                'QUEUED',
                'INGESTING',
                'RAW_EXTRACTED',
                'CLAIMS_PROCESSED',
                'DIAGRAMS_PROCESSED',
                'INDEXED',
                'FAILED'
            ],
            default: 'PENDING'
        },

        version: { type: Number, default: 1 },

        /* ---------- RAW EXTRACTION ---------- */

        raw: {
            abstractText: String,
            claimsText: String,
            descriptionText: String,
            diagramImages: [{
                page: Number,
                secure_url: String
            }],
        },

        /* ---------- STRUCTURED DATA ---------- */

        structured: {

            /* Claims (Week 3) */
            claims: [{
                claimNo: Number,
                text: String,
                dependsOn: [Number],
                expandedText: String,
                isExpanded: { type: Boolean, default: true }
            }],

            /* Description chunks (Week 3) */
            descriptionChunks: [{
                chunkId: String,
                text: String
            }],

            /* Diagrams (Week 4) */
            diagrams: [{
                diagramId: String,
                type: {
                    type: String,
                    enum: ['flowchart', 'block_diagram', 'mechanical', 'unknown']
                },
                representation: {
                    nodes: [mongoose.Schema.Types.Mixed],
                    edges: [mongoose.Schema.Types.Mixed],
                    components: [String],
                    visionEmbeddingRef: String
                },
                semanticSummary: String,
                confidence: Number
            }]
        }
    },

    /* =========================
       ANALYSIS REFERENCES ONLY
       (Snapshots live elsewhere)
    ========================= */

    analysisRefs: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'SimilaritySnapshot'
    }],

    /* ---------- CERTIFICATE / BLOCKCHAIN (OPTIONAL) ---------- */

    certificate: {
        url: String,
        issuedDate: Date
    },

    blockchain: {
        txHash: String,
        blockNumber: Number,
        network: String,
        documentHash: String,
        timestamp: Date
    },

    /* ---------- CHATS / COMMUNICATION ---------- */

    chats: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        message: String,
        type: {
            type: String,
            enum: ['FER', 'response']
        },
        documents: [{
            public_id: String,
            secure_url: String,
            name: String
        }],
        timestamp: { type: Date, default: Date.now }
    }]

}, { timestamps: true });

const IP = mongoose.model('IP', ipSchema);

export const getIP = async (id) => {
    return await IP.findById(id);
};

export const updateIngestionStatus = async (id, status) => {
    return await IP.findByIdAndUpdate(id, { 'ingestion.status': status }, { new: true });
};

export const addRawContent = async (id, rawContent) => {
    return await IP.findByIdAndUpdate(id, {
        'ingestion.raw': rawContent,
        'ingestion.status': 'RAW_EXTRACTED'
    }, { new: true });
};

export const incrementIngestionVersion = async (id) => {
    return await IP.findByIdAndUpdate(id, { $inc: { 'ingestion.version': 1 } }, { new: true });
};

export default IP;
