# 数据格式和接口

不用 `build.py`、想自己生成数据，或想把引擎接到别的程序时看这里。

## 接口

```html
<link rel="stylesheet" href="engine/story.css">
<div id="app"></div>
<script src="data/story.js"></script>
<script src="engine/story.js"></script>
<script>
  const game = StoryEngine.mount(document.getElementById("app"), STORY, {
    saves: 6,            // 手动存档格数
    base: "",            // 素材路径前缀，例如 "https://example.com/story/"
    keyboard: true,      // 是否启用快捷键
    playerName: null,    // 返回玩家名字的函数；不给就用标题页上的输入框
    onClose: null,       // 给了就在标题页最上面显示“返回”，点了执行它；用来嵌进已有的网站
    locale: "zh-CN",     // 存档时间的格式，默认跟随浏览器
    text: { save: "Save", load: "Load" }   // 界面文字，全部项目见 StoryEngine.TEXT
  });
</script>
```

引擎会铺满整个窗口，一个页面放一个。嵌进已有的网站时，先给容器加 `hidden`，要玩的时候去掉，并用 `onClose` 再藏起来。

离线功能是另一个文件，接在后面：`StoryOffline.attach(game, { text: { … } })`。

| 返回的方法 | 作用 |
|---|---|
| `game.start(章节id)` | 开始一章 |
| `game.back()` | 退一句 |
| `game.backToChoice()` | 退回上一个选择 |
| `game.exit()` | 回标题页 |
| `game.refresh()` | 重画标题页 |
| `game.state()` | 当前状态：章节、节点、变量、画面 |
| `game.reached(章节id, 节点)` | 到过没有 |
| `game.progress(章节id)` | `[到过的节点数, 总数]` |
| `game.gallery()` | 图库列表：`[{ id, title, unlocked }]` |
| `game.mark(章节id, 所在节点, 去向节点)` | `fresh` / `half` / `done` |

## 数据

```js
window.STORY = {
  id: "my-story", title: "…", sub: "…", player: "我", askName: true,
  speakers: { "小雨": { side: "right", sprite: "yu" } },
  files: { "bg/room": "assets/bg/room.svg" },     // 种类/名字 -> 路径
  gallery: [{ id: "letter", title: "旧信", chapters: ["01"], frames: ["letter"], ms: 0 }],   // 可省略，省略就没有图库
  chapters: [{
    id: "01", title: "…", sub: "…", ver: "改动后要变的版本号",
    start: "节点名",
    vars: { key: 0 }, bars: [["tea", "茶"]], clamp: { tea: [0, 2] },
    ends: { good: ["标题", "说明"] },
    nodes: { "节点名": [ /* 步骤 */ ] }
  }]
};
```

图库里的动画：`frames` 是各帧名字，`ms` 是每帧毫秒，`id` 是“第一帧~最后一帧”。加 `open: true` 表示不用解锁。

没有变量时，`vars`、`clamp` 写 `{}`，`bars` 写 `[]`。

| 步骤 | 格式 |
|---|---|
| 文字 | `["say", 说话人或 "", 文字, [左右, 立绘] 或 null]` |
| 选项 | `["menu", 提示语, [{ t: 文字, to: 节点, if: 条件, lock: 上锁提示 }]]`，后两项可省略 |
| 跳转 | `["goto", 节点]`、`["if", 条件, 节点]` |
| 结局 | `["finish", 结局名]` |
| 变量 | `["set", 变量, "=" / "+=" / "-=", 数字或变量名]` |
| 画面 | `["bg", 名字]`、`["show", "left" / "right", 立绘或 null]`、`["cg", 名字或 null, 是否移动]`、`["anim", [各帧名字], 毫秒, 是否循环]` |
| 声音和提示 | `["bgm", 名字]`、`["se", 名字]`、`["note", 文字]` |

条件是一组 `[变量, 比较符号, 数字]`，全部成立才算成立。

## ★ ◐ ✓ 怎么算

- ★：选项通往的节点没到过。
- ◐：到过，但从它往后还有没到过的节点。
- ✓：往后全到过了。

往后数的时候，绕回当前菜单，或回到走到这里必经的更早节点（例如大厅），就停下。不这样截断，只要能回大厅，每个选项都会牵连整章。

## 存储

都在 `localStorage`，名字以 `story:故事id:` 开头：`saves` 存档、`slots` 和 `trail` 选择记录、`nodes` 到过的节点、`read` 已读文字、`ends` 结局、`cgs` 解锁的图、`opt` 设置、`name` 玩家名字。
