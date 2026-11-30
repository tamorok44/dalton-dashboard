local relayFile = arg[1] or "addons/DaltonDashboard/Modules/Relay.lua"
local coreFile = arg[2] or "addons/DaltonDashboard/Core.lua"

local function world(name)
  local now, scheduled, timerKeys = 0, {}, {}
  local stats = { attempts = 0, encodes = 0, sessions = {}, targets = {}, errors = {}, snapshots = {}, incoming = {} }
  local db = { character = { name = name, level = 15 }, diagnostics = {} }
  local ns = { SCHEMA_VERSION = 1 }
  local module
  local function after(seconds, action)
    scheduled[#scheduled + 1] = { at = now + seconds, action = action }
  end
  function stats.advance(to)
    while true do
      local first, index
      for i, item in ipairs(scheduled) do
        if item.at <= to and (not first or item.at < first.at) then first, index = item, i end
      end
      if not first then break end
      table.remove(scheduled, index)
      now = first.at
      first.action()
    end
    now = to
  end
  function stats.now() return now end
  function stats.waiting() return #scheduled end
  function ns.Now() return 10000 + math.floor(now) end
  function ns.GetDB() return db end
  function ns.EnsureDB() return db end
  function ns.RegisterModule(_, value) module = value return value end
  function ns.RecordError(_, err) stats.errors[#stats.errors + 1] = err end
  function ns.RecordCompatibility(_, err) error(err) end
  function ns.Schedule(seconds, key, action)
    if timerKeys[key] then return end
    timerKeys[key] = true
    after(seconds, function() timerKeys[key] = nil action() end)
  end

  DaltonDashboardDB = {}
  function GetTime() return now end
  function GetServerTime() return ns.Now() + (stats.clockAdjustment or 0) end
  function UnitFullName() return name end
  function GetNumSubgroupMembers() return 0 end
  C_Timer = { After = after }
  C_EncodingUtil = {
    SerializeCBOR = function(snapshot)
      stats.encodes = stats.encodes + 1
      stats.snapshots[#stats.snapshots + 1] = snapshot
      return tostring(snapshot.character.level) .. string.rep("Q", stats.padding or 9800)
    end,
    CompressString = function(value) return value end,
    EncodeBase64 = function(value) return value end,
    DecodeBase64 = function(value) return value end,
    DecompressString = function(value) return value end,
    DeserializeCBOR = function(encoded)
      return stats.incoming[encoded] or { character = { name = "Chucky Dalton", level = 15 }, inventory = { draft = true }, economy = { draft = true } }
    end,
  }
  C_ChatInfo = {
    RegisterAddonMessagePrefix = function() return true end,
    SendAddonMessage = function(prefix, message, channel, target)
      assert(prefix == "DALTONSYNC" and channel == "WHISPER")
      stats.attempts = stats.attempts + 1
      stats.targets[#stats.targets + 1] = target
      if stats.sendResult then return stats.sendResult end
      local session, index, total, hash, chunk = message:match("^D|([^|]+)|(%d+)|(%d+)|([^|]+)|(.*)$")
      if not session then return 0 end
      if index == "1" then stats.sessions[#stats.sessions + 1] = { id = session, hash = hash, first = chunk } end
      if index == total then
        stats.hubLevel = tonumber(stats.sessions[#stats.sessions].first:sub(1, 2))
        if stats.autoAck ~= false then after(0.01, function() stats.ack(session, hash) end) end
      end
      return 0
    end,
  }

  assert(loadfile(relayFile))("DaltonDashboard", ns)
  module:Initialize()
  function stats.change(level)
    db.character.level = level
    ns.RelaySectionChanged("character")
  end
  function stats.ack(id, hash)
    module:OnEvent("CHAT_MSG_ADDON", "DALTONSYNC", "A|" .. id .. "|" .. hash, "WHISPER", "Cole Dalton")
  end
  function stats.message(message, sender)
    module:OnEvent("CHAT_MSG_ADDON", "DALTONSYNC", message, "WHISPER", sender)
  end
  return stats, ns, db
end

local tests = {}
function tests.changeDuringTransfer()
  local sim, _, db = world("Chucky Dalton")
  sim.change(15)
  sim.advance(5.2)
  assert(#sim.sessions == 1 and sim.sessions[1].first:sub(1, 2) == "15")
  sim.change(16)
  sim.advance(11)
  assert(db.relay.pending == true, "the earlier acknowledgement must not mark newer data sent")
  sim.advance(24)
  assert(#sim.sessions == 2 and sim.sessions[2].first:sub(1, 2) == "16", "the last change must be sent even without another game event")
  assert(db.relay.pending == false)
  assert(sim.waiting() == 0)
  sim.change(16)
  sim.advance(30)
  assert(#sim.sessions == 2 and sim.encodes == 2, "unchanged content must still be suppressed before encoding")
end

function tests.permanentThrottle()
  local sim, ns, db = world("Dolly Dalton")
  sim.sendResult = 3
  sim.change(17)
  sim.advance(30)
  assert(sim.attempts == 9 and sim.waiting() == 0 and ns._relaySending == nil, "the same throttled transfer must stop and release memory")
  assert(db.relay.pending == true and db.relay.lastAttemptOK == false)
  sim.change(18)
  sim.advance(37)
  assert(sim.attempts == 9, "a new event cannot defeat the throttle cooldown")
  sim.sendResult = nil
  sim.change(19)
  sim.advance(52)
  assert(#sim.sessions == 1 and sim.sessions[1].first:sub(1, 2) == "19" and db.relay.pending == false)
end

function tests.onlyCurrentReceipts()
  local sim, _, db = world("Viola Dalton")
  sim.padding = 20
  sim.autoAck = false
  sim.change(17)
  sim.advance(6)
  local first = sim.sessions[1]
  sim.ack(first.id .. "-different", first.hash)
  assert(db.relay.pending == true and db.relay.lastAckHash == nil)
  sim.change(18)
  sim.advance(12)
  local second = sim.sessions[2]
  sim.ack(first.id, first.hash)
  assert(db.relay.pending == true and db.relay.lastAckHash == nil)
  sim.ack(second.id, second.hash)
  assert(db.relay.pending == false and db.relay.lastAckHash == second.hash)

  sim.change(19)
  sim.advance(18)
  local third = sim.sessions[3]
  sim.advance(90)
  sim.ack(third.id, third.hash)
  assert(db.relay.pending == true and db.relay.lastAckHash == second.hash, "a stale confirmation cannot clear pending")
end

function tests.reversionDuringLostReceipt()
  local sim, _, db = world("Chucky Dalton")
  sim.change(15)
  sim.advance(12)
  assert(sim.hubLevel == 15 and db.relay.pending == false)
  sim.autoAck = false
  sim.change(16)
  sim.advance(17.20)
  sim.change(15)
  sim.advance(28)
  assert(sim.hubLevel == 16 and db.relay.pending == true)
  sim.advance(36)
  assert(sim.hubLevel == 15 and #sim.sessions == 3, "a previous ACK must not suppress a return to the old value")
  sim.autoAck = true
  sim.change(15)
  sim.advance(48)
  assert(#sim.sessions == 4 and db.relay.pending == false, "retry must confirm the latest send even when content is identical")
end

function tests.offlineRelay()
  local sim, _, db = world("Chucky Dalton")
  sim.padding = 20
  sim.sendResult = 12
  sim.change(15)
  sim.advance(6)
  assert(sim.attempts == 1 and db.relay.pending == true and sim.waiting() == 0)
  assert(sim.targets[1] == "Cole Dalton", "the relay must work outside a party")
  sim.change(16)
  sim.advance(15)
  assert(sim.attempts == 1 and sim.waiting() == 0)
  sim.sendResult = nil
  sim.message("R|1", "Cole Dalton")
  sim.advance(17)
  assert(sim.attempts == 2 and db.relay.lastOfflineAt == nil and db.relay.pending == false)
  sim.change(17)
  sim.advance(25)
  assert(sim.attempts == 3 and db.relay.pending == false)
end

local function hash(value)
  local result = 5381
  for index = 1, #value do result = (result * 33 + string.byte(value, index)) % 2147483647 end
  return string.format("%08x", result)
end

function tests.boundedReceive()
  local sim, ns = world("Cole Dalton")
  local function buffered()
    local count = 0
    for _ in pairs(ns._relayRx or {}) do count = count + 1 end
    return count
  end
  sim.message(nil, "Chucky Dalton")
  sim.message("D|2|1|2|x|front", "Chucky Dalton")
  sim.message("D|2|1|2|12345678|front", "Unknown Character")
  assert(buffered() == 0)
  sim.message("D|1|1|2|12345678|front", "Chucky Dalton")
  sim.message("D|2|1|2|12345678|front", "Chucky Dalton")
  sim.message("D|3|1|2|12345678|front", "Chucky Dalton")
  assert(buffered() == 2)
  assert(not ns._relayRx["chucky dalton|1"] and ns._relayRx["chucky dalton|2"] and ns._relayRx["chucky dalton|3"])
  sim.advance(121)
  sim.message("D|4|1|1|" .. hash("scope") .. "|scope", "Chucky Dalton")
  assert(buffered() == 0 and sim.attempts == 1)
  local record = DaltonDashboardDB.relayInbox["chucky dalton"]
  assert(record.charDb.character.level == 15 and record.charDb.inventory == nil and record.charDb.economy == nil)
end

function tests.receiveEvidenceAndOrdering()
  local sim = world("Cole Dalton")
  local function payload(level, at, sequence)
    return { schemaVersion = 1, character = { name = "Chucky Dalton", level = level },
      meta = { lastUpdatedAt = at }, relay = sequence and { sentAt = at, sequence = sequence },
      inventory = { localOnly = true }, otherPrivateData = { localOnly = true } }
  end
  local function message(session, value, part, total, sentHash)
    sim.message("D|" .. session .. "|" .. (part or 1) .. "|" .. (total or 1) .. "|" .. (sentHash or hash(value)) .. "|" .. value,
      "Chucky Dalton")
  end
  local function inbox() return DaltonDashboardDB.relayInbox["chucky dalton"] end

  -- Older versions have capture metadata without a transmission sequence.
  sim.incoming.legacy = payload(15, 10001)
  sim.incoming.legacy.schemaVersion = nil
  message("legacy", "legacy")
  assert(inbox().charDb.character.level == 15, "historical relay stays readable")

  sim.incoming.older = payload(16, 10002, 11)
  sim.incoming.newer = payload(17, 10002, 12)
  sim.incoming.older.relay.sentAt = 10008
  sim.incoming.newer.relay.sentAt = 10008
  message("old", "ol", 1, 2, hash("older"))
  message("new", "newer")
  assert(inbox().charDb.character.level == 17)
  local newer = inbox()
  message("old", "der", 2, 2, hash("older"))
  assert(inbox() == newer, "a late older transfer must not replace the confirmed inbox")
  assert(sim.attempts == 2, "a discarded older transfer is not acknowledged as current")
  message("new", "newer")
  assert(sim.attempts == 3 and inbox() == newer, "retry of the same receipt keeps immutable inbox evidence")
  assert(newer.charDb.relay == nil and newer.charDb.inventory == nil and newer.charDb.otherPrivateData == nil,
    "only bridge-safe snapshot domains may reach the relay postbox")

  sim.incoming.future = payload(19, 10003, 13)
  sim.incoming.future.schemaVersion = 2
  message("future", "future")
  assert(inbox() == newer and sim.attempts == 3, "unknown formats must not evict a usable record")

  sim.incoming.currentLegacy = payload(18, 10004)
  message("legacy-current", "currentLegacy")
  assert(inbox().charDb.character.level == 18 and sim.attempts == 4,
    "newer legacy capture must stay compatible even when the prior snapshot was sent later")
  sim.incoming.staleLegacy = payload(16, 10003)
  message("legacy-stale", "staleLegacy")
  assert(inbox().charDb.character.level == 18, "older legacy capture is held even when it starts arriving late")
end

function tests.relayVersionMonotoneDuringClockAdjustment()
  local sim = world("Chucky Dalton")
  sim.padding = 20
  sim.change(15)
  sim.advance(6)
  sim.clockAdjustment = -30
  sim.change(16)
  sim.advance(12)
  local first, second = sim.snapshots[1].relay, sim.snapshots[2].relay
  assert(second.sentAt == first.sentAt and second.sequence == first.sequence + 1,
    "relay order must remain monotone when the available clock moves backward")
end

function tests.savedVariablesInitialization()
  local buildReads = 0
  function GetBuildInfo()
    buildReads = buildReads + 1
    return "1.60.1", "71139", "date", 16001
  end
  DaltonDashboardDB = { settings = true }
  local retained = { where = "Spellbook", message = "historical entry" }
  local untouched = { level = 18 }
  DaltonDashboardCharDB = { meta = "old invalid value", character = untouched,
    diagnostics = { errors = {{ where = "RegisterEvent:LEGACY" }, retained, true}, modules = { QA = true }, compatibility = false } }
  local ns = {}
  assert(loadfile(coreFile))("DaltonDashboard", ns)
  local db = ns.GetDB()
  assert(db.character == untouched and db.meta.interface == 16001 and type(DaltonDashboardDB.settings) == "table")
  local errors = db.diagnostics.errors
  assert(#errors == 1 and errors[1] == retained)
  assert(ns.Run({ name = "QA", OnEvent = function() return true end }, "OnEvent"))
  for _ = 1, 1000 do assert(ns.GetDB() == db) end
  assert(buildReads == 1 and db.diagnostics.errors == errors, "ordinary events must reuse initialized metadata and diagnostics")
  DaltonDashboardCharDB = { diagnostics = true }
  assert(type(ns.GetDB().diagnostics.errors) == "table" and buildReads == 2, "a replaced historical table must initialize independently")
end

function tests.unregisteredCharactersDoNotScheduleRelay()
  local sim, _, db = world("Unregistered Character")
  sim.change(18)
  assert(sim.waiting() == 0 and not db.relay)
  sim.advance(100)
  assert(sim.attempts == 0 and sim.encodes == 0)
end

local order = { "changeDuringTransfer", "permanentThrottle", "onlyCurrentReceipts", "reversionDuringLostReceipt", "offlineRelay", "boundedReceive",
  "receiveEvidenceAndOrdering", "relayVersionMonotoneDuringClockAdjustment", "savedVariablesInitialization", "unregisteredCharactersDoNotScheduleRelay" }
local failed = 0
for _, name in ipairs(order) do
  local ok, err = pcall(tests[name])
  if ok then print("PASS " .. name) else print("FAIL " .. name .. ": " .. tostring(err)) failed = failed + 1 end
end
assert(failed == 0, tostring(failed) .. " failed relay tests")
