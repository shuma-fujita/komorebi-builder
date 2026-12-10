# Komorebi Builder

現実世界の地図整備・OSM編集を担当する独立プロジェクト。移行元の [Komorebi](https://github.com/shuma-fujita/komorebi) は維持する。

現在は段階移行中。開発入口は `komorebi3d/dev.html`。新旧2km地図、描画A/B、段階生成、編集プレビューを接続する初期実装を追加済み。実機・性能・非同期ロゴ再生成・OAuth復帰・保存後の描画更新は未検証または未接続。旧環境との機能同等性は未確立。

Engine固定参照: [aeb84fc](https://github.com/shuma-fujita/komorebi-engine/commit/aeb84fc88f3e60c9c5a0717815ab2dd5e3a3551e)。天体表示・ゲーム固有機能は対象外。OSM認証・書き込み、定期更新、Pages配信は設定と検証が完了するまで有効化しない。

静的確認: `node scripts/check-builder.mjs`（構文と相対importの存在のみ）。

## UI移行の修正方針

旧Komorebiのパネル配置・タッチ操作・新旧地図A/B比較を維持する。独自矢印操作は廃止対象。Builderは固定の明るい簡易描画とし、太陽・月・大気・落ち影・森・NPCは対象外。既存の建物形状・ロゴ・編集機能は維持する。`komorebi3d/mock.html` は旧UIから不要部分を除いた確認用モック（3Dなし）。現行devへの接続は未完了。

承認済みモック（ユーザー実機PASS）をdevへ接続。既存InvisibleTouchAdapterを移植、画面A/Bを個別描画・共通視点とした。固定無指向光の既定設定を維持。新旧生成の共有・旧操作の完全同等性・実機確認は残る。

建物ラベル・テナント情報・ラベルデバッグ・地図ファイル名はBuilder専用とする。既存ラベル機能を維持し、本家の地図ファイル名表示を復元。ラベルデバッグ設定を再生成後にも適用。実機確認待ち。
