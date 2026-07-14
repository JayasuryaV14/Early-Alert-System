const mongoose = require("mongoose");

const portalLogSchema = new mongoose.Schema({
  portal: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Portal", 
    required: true 
  },
  status: { 
    type: String, 
    required: true 
  },
  ping: { 
    type: Number, 
    default: 0 
  },
  response: { 
    type: Number, 
    default: 0 
  },
  packetLoss: { 
    type: Number, 
    default: 0 
  }
}, { timestamps: true });

module.exports = mongoose.model("PortalLog", portalLogSchema);
