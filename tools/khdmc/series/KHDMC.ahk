#Requires AutoHotkey v2.0
#SingleInstance Force

; Each row has game, action names, then F6 and F7 for Classic, Roxas and Friends.
; Digits index the action names from 1. A dash waits an extra step.
games := [
    ["KH Final Mix", "Attack Jump Guard Magic", "311", "211", "2111", "214", "41", "314"],
    ["Re:Chain of Memories", "Play Stock Next Dodge", "231", "411", "23232", "42", "321", "3321"],
    ["KH II Final Mix", "Attack Jump Guard Reaction", "311", "114", "2111", "214", "41", "314"],
    ["358/2 Days", "Attack Jump Dodge Magic", "311", "141", "2111", "214", "41", "341"],
    ["Birth by Sleep", "Attack Jump Command Next", "131", "43", "2113", "431", "343", "1343"],
    ["Re:coded", "Attack Jump Command Next", "113", "431", "2113", "243", "343", "4343"],
    ["Dream Drop Distance", "Attack Jump Dodge Command", "311", "34", "3211", "214", "41", "341"],
    ["0.2 Fragmentary Passage", "Attack Jump Guard Magic", "311", "414", "2114", "241", "441", "314"],
    ["KH III", "Attack Jump NextKeyblade Situation", "131", "14", "2113", "311", "41", "341"],
    ["Melody of Memory", "Attack Jump Ability", "1", "2", "1", "3", "2", "3"]
]
styles := ["Classic", "Roxas", "Friends"]
target := 0
busy := false
branch := false
canBranch := false
generation := 0
score := 0
lastBeat := 0
style := 1
testMode := A_Args.Length && A_Args[1] == "--test"
trace := ""
panel := Gui(, "KHDMC Combat Tools - Routes")
panel.SetFont("s10", "Segoe UI")
panel.AddText(, "Game")
titles := []
for game in games
    titles.Push(game[1])
pick := panel.AddDropDownList("w460 Choose1", titles)
panel.AddText(, "Style (F8 to cycle while armed)")
choice := panel.AddDropDownList("w460 Choose1", styles)
panel.AddText(, "Match each action to a single game key (A-Z or 0-9)")
labels := []
boxes := []
loop 4 {
    labels.Push(panel.AddText("xm w135", ""))
    boxes.Push(panel.AddEdit("x+4 yp-3 w52 Limit1 Uppercase", ""))
}
panel.AddText("xm w135", "Step (80-800 ms)")
gap := panel.AddEdit("x+4 yp-3 w62 Number Limit3", "180")
guide := panel.AddText("xm w460 h64", "")
panel.AddText(, "Target window")
windows := panel.AddDropDownList("w460", [])
handles := []
panel.AddButton("w100", "Refresh").OnEvent("Click", refresh)
panel.AddButton("x+10 w150", "Arm selected game").OnEvent("Click", arm)
panel.AddButton("x+10 w120", "Stop (F9)").OnEvent("Click", stop)
status := panel.AddText("xm w460 h45", "Disarmed. Set your bindings before arming.")
panel.OnEvent("Close", (*) => ExitApp())
pick.OnEvent("Change", loadGame)
choice.OnEvent("Change", updateStyle)
loadGame()
if testMode {
    selfTest()
    ExitApp()
}
refresh()
panel.Show()

loadGame(*) {
    stop()
    names := StrSplit(games[pick.Value][2], " ")
    for i, box in boxes {
        labels[i].Text := i <= names.Length ? names[i] : ""
        box.Enabled := i <= names.Length
        box.Value := ""
    }
    updateStyle()
}

updateStyle(*) {
    global style, score, lastBeat
    style := choice.Value
    score := lastBeat := 0
    guide.Text := "F6    " routeText(1) Chr(10) "F7    " routeText(2) Chr(10)
        . (isRhythm() ? "Manual timing challenge. One tap per press." : "F7 branches during F6. F9 stops. Leaving the game disarms.")
}

isRhythm() => pick.Value = games.Length
route(n) => games[pick.Value][2 + (style - 1) * 2 + n]

routeText(n) {
    names := StrSplit(games[pick.Value][2], " ")
    text := ""
    for step in StrSplit(route(n))
        text .= (text ? " > " : "") (step = "-" ? "wait" : names[Integer(step)])
    return text
}

refresh(*) {
    global handles
    stop()
    handles := []
    windows.Delete()
    for id in WinGetList() {
        try {
            title := WinGetTitle(id)
            if title != "" && id != panel.Hwnd && WinGetProcessName(id) != "explorer.exe" {
                windows.Add([title " (" WinGetProcessName(id) ")"])
                handles.Push(id)
            }
        }
    }
}

validKey(key) => RegExMatch(key, "^[A-Za-z0-9]$")

arm(*) {
    global target, bindings, delay
    stop()
    bindings := []
    for box in boxes {
        if box.Enabled {
            if !validKey(box.Value)
                return MsgBox("Enter one letter or digit for each action.")
            bindings.Push(StrLower(box.Value))
        }
    }
    if !IsInteger(gap.Value) || Integer(gap.Value) < 80 || Integer(gap.Value) > 800
        return MsgBox("Use a step between 80 and 800 milliseconds.")
    delay := Integer(gap.Value)
    if !windows.Value
        return MsgBox("Select the game window first.")
    id := handles[windows.Value]
    try {
        if windows.Text != WinGetTitle(id) " (" WinGetProcessName(id) ")"
            throw Error("Window changed")
        WinActivate(id)
        if !WinWaitActive(id,, 2)
            throw Error("Window inactive")
    } catch {
        return MsgBox("Refresh and select the game window again.")
    }
    target := id
    status.Text := "Armed. F6 / F7 play, F8 cycles styles, F9 stops."
    SetTimer(watchFocus, 30)
    showStatus(styles[style])
}

watchFocus() {
    if target && !WinActive(target)
        stop()
}

stop(*) {
    global target, generation, lastBeat, score
    target := lastBeat := score := 0
    generation += 1
    SetTimer(watchFocus, 0)
    ToolTip()
    status.Text := "Disarmed."
}

showStatus(text) {
    if !testMode {
        ToolTip(text)
        SetTimer(clearTip, -1200)
    }
}
clearTip() => ToolTip()

nextStyle() {
    global generation
    generation += 1
    choice.Choose(Mod(style, 3) + 1)
    updateStyle()
    showStatus(styles[style] "  |  " guide.Text)
    KeyWait("F8")
}

beat(now) {
    global lastBeat, score
    score := lastBeat && Abs(now - lastBeat - delay) <= 50 ? score + 1 : 1
    lastBeat := now
    showStatus(styles[style] " timing streak " score)
}

play(n) {
    global busy, trace, branch, canBranch
    if busy {
        if n = 2 && canBranch
            branch := true
        return
    }
    busy := true
    token := generation
    branch := false
    canBranch := n = 1 && !isRhythm()
    try {
        if isRhythm()
            beat(A_TickCount)
        steps := StrSplit(route(n))
        while steps.Length {
            if token != generation || !target || (!testMode && !WinActive(target))
                return
            if branch {
                steps := StrSplit(route(2))
                branch := canBranch := false
            }
            step := steps.RemoveAt(1)
            if step = "-" {
                if !testMode
                    Sleep(delay)
                continue
            }
            key := bindings[Integer(step)]
            if testMode
                trace .= key
            else {
                SetKeyDelay(-1, 35)
                SendEvent("{" key "}")
                if steps.Length
                    Sleep(delay - 35)
            }
        }
    } finally {
        busy := branch := canBranch := false
    }
}

#HotIf target && WinActive(target)
F6::{
    play(1)
    KeyWait("F6")
}
F7::{
    play(2)
    KeyWait("F7")
}
F8::nextStyle()
F9::stop()
#HotIf

selfTest() {
    global target, trace, bindings, delay
    delay := 180
    count := 0
    for i, game in games {
        pick.Choose(i)
        loadGame()
        bindings := []
        for j, name in StrSplit(game[2], " ")
            bindings.Push(Chr(96+j))
        for s, label in styles {
            choice.Choose(s)
            updateStyle()
            target := 1
            loop 2 {
                trace := ""
                play(A_Index)
                if !trace || (isRhythm() && StrLen(trace) != 1)
                    throw Error("Missing route or automated beat")
                count++
            }
        }
    }
    stop()
    trace := ""
    play(1)
    beat(1000)
    beat(1180)
    if trace || score != 2 || count != 60 || validKey("+") || !validKey("A")
        throw Error("Safety or timing check failed")
    beat(1500)
    if score != 1
        throw Error("Miss did not reset score")
    FileAppend(count " routes passed" Chr(10), "*")
}
