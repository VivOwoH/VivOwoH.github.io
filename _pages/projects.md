---
layout: page
title: Projects
permalink: /projects/
description: Wireless, power systems, games and web. Pick a card for the details.
nav: true
nav_order: 3
---

<!-- Cards come from _data/featured_projects.yml, the short list from _data/more_repos.yml. The older write-ups in _projects/ are still published at their own URLs, just not listed. -->
<p class="github-link">
  <a class="button" href="https://github.com/{{ site.data.socials.github_username }}" target="_blank" rel="noopener noreferrer"><i class="ti ti-brand-github" aria-hidden="true"></i> github.com/{{ site.data.socials.github_username }}</a>
</p>

<div class="project-grid">
  {% for project in site.data.featured_projects %}
    {% include featured_project.liquid project=project %}
  {% endfor %}
</div>

<h2 class="more-title" data-reveal>More on GitHub</h2>
<ul class="more-repos" data-reveal>
  {% for item in site.data.more_repos %}
    <li>
      <a href="https://github.com/{{ item.repo }}" target="_blank" rel="noopener noreferrer">
        <i class="ti ti-{{ item.icon }}" aria-hidden="true"></i>
        <strong>{{ item.name }}</strong>
        <span>{{ item.description }}</span>
        <i class="ti ti-arrow-up-right" aria-hidden="true"></i>
      </a>
    </li>
  {% endfor %}
</ul>
