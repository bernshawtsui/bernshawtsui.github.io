---
title: "How a Spark Shuffle Moves Your Rows (Interactive)"
date: 2026-11-28T00:00:00+08:00
tags: ["spark", "databricks"]
author: "Wenshuo"
showToc: false
draft: false
hidemeta: false
comments: true
description: "An interactive, step-by-step walkthrough of a Spark shuffle — map tasks, shuffle files, reduce tasks, skew, AQE and partition sizing."
disableHLJS: true
disableShare: false
hideSummary: false
searchHidden: false
ShowReadingTime: false
ShowBreadCrumbs: true
ShowPostNavLinks: true
ShowWordCount: false
UseHugoToc: true
---

Follow six orders and four customers through a sort-merge join and a count: from Parquet files, through map tasks and shuffle files on local disk, to reduce tasks and the number in your notebook.

The explainer covers:

- A 14-step animated walkthrough of shuffle write, the stage boundary and shuffle read
- How Spark UI terms map to the Databricks query profile (Sink / Source)
- Shuffle files vs. spill
- A **skew lab** showing why more partitions don't shrink a hot key
- Which operations suffer from skew, and four ways to fix a skewed join
- What AQE does at the stage boundary
- Join strategies, and a **partition sizing calculator**

<p align="center" style="margin: 2rem 0;">
  <a href="/spark-shuffle/" style="display: inline-block; padding: 0.8rem 1.6rem; border-radius: 8px; background: var(--primary); color: var(--theme); font-weight: 700; text-decoration: none;">Open the interactive explainer →</a>
</p>
