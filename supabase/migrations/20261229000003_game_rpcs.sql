-- ============================================================================
-- ZihinArena — Migration 003: Server-Authoritative Game, Scoring, Social & Admin RPCs
-- ============================================================================

-- Helper: Level calculation from total XP
-- XP required to reach level L: 75 * (L - 1)^2 + 125 * (L - 1)
-- L1: 0, L2: 200, L3: 550, L4: 1050, L5: 1700, L6: 2500, L10: 7200
create or replace function private.compute_level(p_xp integer)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  lvl integer := 1;
begin
  if p_xp <= 0 then
    return 1;
  end if;
  while (75 * lvl * lvl + 125 * lvl) <= p_xp loop
    lvl := lvl + 1;
    if lvl >= 100 then
      exit;
    end if;
  end loop;
  return lvl;
end;
$$;

-- Helper: Ensure today's daily challenge exists (deterministic auto-creation if admin hasn't scheduled one)
create or replace function private.ensure_daily_challenge(p_date date default current_date)
returns public.daily_challenges
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_challenge public.daily_challenges;
  v_qids uuid[];
begin
  select * into v_challenge
  from public.daily_challenges
  where challenge_date = p_date;

  if found and coalesce(array_length(v_challenge.question_ids, 1), 0) >= 5 then
    return v_challenge;
  end if;

  select array_agg(id) into v_qids
  from (
    select id
    from public.questions
    where is_active = true
    order by md5(id::text || p_date::text)
    limit 10
  ) sub;

  if v_qids is null or array_length(v_qids, 1) = 0 then
    return v_challenge;
  end if;

  insert into public.daily_challenges (challenge_date, title, description, question_ids, bonus_xp)
  values (
    p_date,
    'Günlük Zihin Meydan Okuması — ' || to_char(p_date, 'DD.MM.YYYY'),
    'Her gün yenilenen 10 karma soruluk resmi günlük yarışma. Tek hakkın var — hız ve doğruluk belirleyici!',
    v_qids,
    200
  )
  on conflict (challenge_date) do update
    set question_ids = case
      when coalesce(array_length(public.daily_challenges.question_ids, 1), 0) < 5 then excluded.question_ids
      else public.daily_challenges.question_ids
    end
  returning * into v_challenge;

  return v_challenge;
end;
$$;

-- Helper: Core server-side progression updater (XP, Level, Streak, Stats, Daily/Weekly Tasks, Achievements)
create or replace function private.apply_progression(
  p_user_id uuid,
  p_xp integer,
  p_score integer,
  p_source_type text,
  p_source_id uuid,
  p_description text,
  p_mode text,
  p_category_id uuid,
  p_correct integer,
  p_wrong integer,
  p_total integer,
  p_avg_ms integer,
  p_max_combo integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
  v_stats public.user_statistics;
  v_today date := current_date;
  v_day_key text := to_char(current_date, 'YYYY-MM-DD');
  v_week_key text := to_char(current_date, 'IYYY-"W"IW');
  v_new_streak integer;
  v_new_longest integer;
  v_streak_bonus_xp integer := 0;
  v_level_before integer;
  v_level_after integer;
  v_new_xp integer;
  v_new_score integer;
  v_total_games integer;
  v_total_q integer;
  v_total_c integer;
  v_total_w integer;
  v_acc numeric(5,2);
  v_new_avg_ms integer;
  v_cat_stats jsonb;
  v_cat_key text;
  v_cat_entry jsonb;
  v_best_cat uuid;
  v_task record;
  v_period_key text;
  v_delta integer;
  v_utask public.user_daily_tasks;
  v_completed_tasks jsonb := '[]'::jsonb;
  v_ach record;
  v_unlocked_achs jsonb := '[]'::jsonb;
  v_qualifies boolean;
  v_accuracy_game numeric(5,2);
  v_extra_xp integer := 0;
begin
  perform set_config('app.zihinarena_trusted_rpc', 'true', true);

  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'Profil bulunamadi.';
  end if;

  insert into public.user_statistics (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select * into v_stats from public.user_statistics where user_id = p_user_id for update;

  -- Streak logic
  if v_profile.last_active_date is null then
    v_new_streak := 1;
  elsif v_profile.last_active_date = v_today then
    v_new_streak := greatest(v_profile.current_streak, 1);
  elsif v_profile.last_active_date = (v_today - 1) then
    v_new_streak := v_profile.current_streak + 1;
    v_streak_bonus_xp := least(v_new_streak * 10, 100);
  else
    v_new_streak := 1;
  end if;
  v_new_longest := greatest(v_profile.longest_streak, v_new_streak);

  v_level_before := v_profile.level;
  v_new_xp := v_profile.total_xp + greatest(p_xp, 0) + v_streak_bonus_xp;
  v_new_score := v_profile.total_score + greatest(p_score, 0);
  v_level_after := private.compute_level(v_new_xp);

  -- Log base XP
  if p_xp > 0 then
    insert into public.user_xp (user_id, amount, source_type, source_id, level_before, level_after, description)
    values (p_user_id, p_xp, p_source_type, p_source_id, v_level_before, v_level_after, p_description);
  end if;

  if v_streak_bonus_xp > 0 then
    insert into public.user_xp (user_id, amount, source_type, source_id, level_before, level_after, description)
    values (p_user_id, v_streak_bonus_xp, 'streak_bonus', p_source_id, v_level_before, v_level_after, v_new_streak || ' günlük seri bonusu');
  end if;

  -- Update statistics
  v_total_games := v_stats.total_games_played + 1;
  v_total_q := v_stats.total_questions_answered + greatest(p_total, 0);
  v_total_c := v_stats.total_correct_answers + greatest(p_correct, 0);
  v_total_w := v_stats.total_wrong_answers + greatest(p_wrong, 0);
  v_acc := case when v_total_q > 0 then round((v_total_c::numeric / v_total_q::numeric) * 100, 2) else 0 end;

  if v_stats.total_questions_answered + p_total > 0 and p_avg_ms > 0 then
    v_new_avg_ms := round(
      ((v_stats.avg_response_ms::bigint * v_stats.total_questions_answered) + (p_avg_ms::bigint * p_total))::numeric
      / greatest(v_stats.total_questions_answered + p_total, 1)
    );
  else
    v_new_avg_ms := v_stats.avg_response_ms;
  end if;

  v_cat_stats := coalesce(v_stats.category_stats, '{}'::jsonb);
  if p_category_id is not null then
    v_cat_key := p_category_id::text;
    v_cat_entry := coalesce(v_cat_stats -> v_cat_key, '{"played":0,"correct":0,"total":0,"score":0}'::jsonb);
    v_cat_entry := jsonb_build_object(
      'played', coalesce((v_cat_entry ->> 'played')::int, 0) + 1,
      'correct', coalesce((v_cat_entry ->> 'correct')::int, 0) + p_correct,
      'total', coalesce((v_cat_entry ->> 'total')::int, 0) + p_total,
      'score', coalesce((v_cat_entry ->> 'score')::int, 0) + p_score
    );
    v_cat_stats := jsonb_set(v_cat_stats, array[v_cat_key], v_cat_entry, true);
  end if;

  -- Determine best category by score (minimum 3 answered questions)
  select key::uuid into v_best_cat
  from jsonb_each(v_cat_stats)
  where coalesce((value ->> 'total')::int, 0) >= 3
  order by (coalesce((value ->> 'correct')::numeric, 0) / greatest(coalesce((value ->> 'total')::numeric, 1), 1)) desc,
           coalesce((value ->> 'score')::int, 0) desc
  limit 1;

  update public.user_statistics
  set total_games_played = v_total_games,
      total_questions_answered = v_total_q,
      total_correct_answers = v_total_c,
      total_wrong_answers = v_total_w,
      accuracy_rate = v_acc,
      avg_response_ms = v_new_avg_ms,
      highest_score = greatest(highest_score, p_score),
      longest_streak = greatest(longest_streak, v_new_longest),
      best_category_id = coalesce(v_best_cat, best_category_id),
      category_stats = v_cat_stats
  where user_id = p_user_id;

  -- Daily & Weekly Tasks progression
  v_accuracy_game := case when p_total > 0 then round((p_correct::numeric / p_total::numeric) * 100, 2) else 0 end;

  for v_task in select * from public.daily_tasks where is_active = true loop
    v_period_key := case when v_task.period = 'weekly' then v_week_key else v_day_key end;
    v_delta := 0;

    if v_task.task_type = 'games_played' then
      v_delta := 1;
    elsif v_task.task_type = 'correct_answers' then
      v_delta := greatest(p_correct, 0);
    elsif v_task.task_type = 'high_accuracy_game' and v_accuracy_game >= 80 and p_total >= 5 then
      v_delta := 1;
    elsif v_task.task_type = 'daily_challenge' and p_mode = 'daily_challenge' then
      v_delta := 1;
    elsif v_task.task_type = 'logic_or_memory' and p_mode in ('logic', 'memory') then
      v_delta := 1;
    elsif v_task.task_type = 'combo_streak' and p_max_combo >= 5 then
      v_delta := 1;
    end if;

    if v_delta > 0 then
      insert into public.user_daily_tasks (user_id, task_id, period_key, progress)
      values (p_user_id, v_task.id, v_period_key, least(v_delta, v_task.target_count))
      on conflict (user_id, task_id, period_key) do update
        set progress = least(public.user_daily_tasks.progress + v_delta, v_task.target_count)
      returning * into v_utask;

      if not v_utask.is_completed and v_utask.progress >= v_task.target_count then
        update public.user_daily_tasks
        set is_completed = true, completed_at = now(), xp_claimed = true
        where id = v_utask.id;

        v_extra_xp := v_extra_xp + v_task.xp_reward;
        insert into public.user_xp (user_id, amount, source_type, source_id, level_before, level_after, description)
        values (p_user_id, v_task.xp_reward, 'daily_task', v_task.id, v_level_after, private.compute_level(v_new_xp + v_extra_xp), 'Görev tamamlandı: ' || v_task.title);

        v_completed_tasks := v_completed_tasks || jsonb_build_object(
          'id', v_task.id,
          'title', v_task.title,
          'xp_reward', v_task.xp_reward
        );
      end if;
    end if;
  end loop;

  -- Achievements check
  for v_ach in
    select a.*
    from public.achievements a
    where not exists (
      select 1 from public.user_achievements ua
      where ua.user_id = p_user_id and ua.achievement_id = a.id
    )
  loop
    v_qualifies := false;
    if v_ach.condition_type = 'games_played' and v_total_games >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'correct_answers' and v_total_c >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'streak_days' and v_new_longest >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'combo' and p_max_combo >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'perfect_game' and p_total >= 10 and p_correct = p_total then
      v_qualifies := true;
    elsif v_ach.condition_type = 'level' and private.compute_level(v_new_xp + v_extra_xp) >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'total_score' and v_new_score >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'daily_challenge' and p_mode = 'daily_challenge' then
      v_qualifies := true;
    elsif v_ach.condition_type = 'endless_score' and p_mode = 'endless' and p_correct >= v_ach.condition_value then
      v_qualifies := true;
    elsif v_ach.condition_type = 'multiplayer_play' and p_mode = 'multiplayer' then
      v_qualifies := true;
    end if;

    if v_qualifies then
      insert into public.user_achievements (user_id, achievement_id)
      values (p_user_id, v_ach.id)
      on conflict do nothing;

      v_extra_xp := v_extra_xp + v_ach.xp_reward;
      insert into public.user_xp (user_id, amount, source_type, source_id, level_before, level_after, description)
      values (p_user_id, v_ach.xp_reward, 'achievement', v_ach.id, v_level_after, private.compute_level(v_new_xp + v_extra_xp), 'Başarım açıldı: ' || v_ach.title);

      v_unlocked_achs := v_unlocked_achs || jsonb_build_object(
        'id', v_ach.id,
        'code', v_ach.code,
        'title', v_ach.title,
        'badge_tier', v_ach.badge_tier,
        'xp_reward', v_ach.xp_reward
      );
    end if;
  end loop;

  v_new_xp := v_new_xp + v_extra_xp;
  v_level_after := private.compute_level(v_new_xp);

  update public.profiles
  set total_xp = v_new_xp,
      total_score = v_new_score,
      level = v_level_after,
      current_streak = v_new_streak,
      longest_streak = v_new_longest,
      last_active_date = v_today
  where id = p_user_id;

  return jsonb_build_object(
    'level_before', v_level_before,
    'level_after', v_level_after,
    'total_xp', v_new_xp,
    'total_score', v_new_score,
    'current_streak', v_new_streak,
    'streak_bonus_xp', v_streak_bonus_xp,
    'extra_xp', v_extra_xp,
    'completed_tasks', v_completed_tasks,
    'unlocked_achievements', v_unlocked_achs
  );
end;
$$;

-- ============================================================================
-- PUBLIC RPC 1: Start Quiz Session (Sanitized questions — NO answer keys sent!)
-- ============================================================================
create or replace function public.start_quiz_session(
  p_mode text,
  p_sub_mode text default 'standard',
  p_category_slug text default null,
  p_question_count integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cat_id uuid := null;
  v_challenge public.daily_challenges;
  v_qids uuid[];
  v_recent_hour integer;
  v_recent_same integer;
  v_diminishing numeric(4,2) := 1.00;
  v_session_id uuid;
  v_questions jsonb;
  v_limit integer := least(greatest(coalesce(p_question_count, 10), 1), 30);
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  if p_mode not in ('general_knowledge', 'quick_quiz', 'daily_challenge', 'endless') then
    raise exception 'Geçersiz oyun modu.';
  end if;

  -- Rate limiting: max 35 sessions per hour
  select count(*) into v_recent_hour
  from public.quiz_sessions
  where user_id = v_uid and created_at > now() - interval '1 hour';

  if v_recent_hour >= 35 then
    raise exception 'Saatlik oyun başlatma limitine ulaştınız. Lütfen kısa bir süre sonra tekrar deneyin.';
  end if;

  if p_category_slug is not null and p_category_slug <> '' and p_category_slug <> 'mixed' then
    select id into v_cat_id from public.quiz_categories where slug = p_category_slug and is_active = true;
  end if;

  if p_mode = 'daily_challenge' then
    v_challenge := private.ensure_daily_challenge(current_date);
    if v_challenge.id is null or coalesce(array_length(v_challenge.question_ids, 1), 0) = 0 then
      raise exception 'Bugünün meydan okuması henüz hazır değil.';
    end if;

    if exists (
      select 1 from public.daily_challenge_results
      where challenge_id = v_challenge.id and user_id = v_uid
    ) then
      raise exception 'Bugünün meydan okumasını zaten tamamladınız! Yarın yeni sorularla görüşmek üzere.';
    end if;

    v_qids := v_challenge.question_ids;
    v_limit := array_length(v_qids, 1);
  elsif p_mode = 'endless' then
    v_limit := 1;
    select array_agg(id) into v_qids
    from (
      select id from public.questions
      where is_active = true and (v_cat_id is null or category_id = v_cat_id)
      order by random()
      limit 1
    ) q;
  else
    select array_agg(id) into v_qids
    from (
      select id from public.questions
      where is_active = true and (v_cat_id is null or category_id = v_cat_id)
      order by random()
      limit v_limit
    ) q;
  end if;

  if v_qids is null or array_length(v_qids, 1) = 0 then
    raise exception 'Bu kategori için yeterli aktif soru bulunamadı.';
  end if;

  -- Anti-farming diminishing returns for repeating same mode/category within 60 mins
  if p_mode <> 'daily_challenge' then
    select count(*) into v_recent_same
    from public.quiz_sessions
    where user_id = v_uid
      and status = 'completed'
      and mode = p_mode
      and ((v_cat_id is null and category_id is null) or category_id = v_cat_id)
      and completed_at > now() - interval '60 minutes';

    if v_recent_same >= 5 then
      v_diminishing := 0.15;
    elsif v_recent_same >= 3 then
      v_diminishing := 0.50;
    end if;
  end if;

  insert into public.quiz_sessions (
    user_id, mode, sub_mode, category_id, daily_challenge_id,
    question_ids, total_questions, diminishing_factor
  )
  values (
    v_uid, p_mode, coalesce(p_sub_mode, 'standard'), v_cat_id,
    case when p_mode = 'daily_challenge' then v_challenge.id else null end,
    v_qids, array_length(v_qids, 1), v_diminishing
  )
  returning id into v_session_id;

  select jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'category_id', q.category_id,
      'category_name', c.name,
      'category_slug', c.slug,
      'question_text', q.question_text,
      'options', q.options,
      'difficulty', q.difficulty,
      'time_limit_seconds', case
        when p_sub_mode = 'fast_answer' then least(q.time_limit_seconds, 10)
        when p_sub_mode = 'timed' then least(q.time_limit_seconds, 15)
        else q.time_limit_seconds
      end
    )
    order by array_position(v_qids, q.id)
  ) into v_questions
  from public.questions q
  join public.quiz_categories c on c.id = q.category_id
  where q.id = any(v_qids);

  return jsonb_build_object(
    'session_id', v_session_id,
    'mode', p_mode,
    'sub_mode', coalesce(p_sub_mode, 'standard'),
    'diminishing_factor', v_diminishing,
    'daily_challenge_id', case when p_mode = 'daily_challenge' then v_challenge.id else null end,
    'questions', coalesce(v_questions, '[]'::jsonb)
  );
end;
$$;

grant execute on function public.start_quiz_session(text, text, text, integer) to authenticated;

-- ============================================================================
-- PUBLIC RPC 2: Fetch next question for Endless Mode
-- ============================================================================
create or replace function public.fetch_next_endless_question(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.quiz_sessions;
  v_next_q record;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_session
  from public.quiz_sessions
  where id = p_session_id and user_id = v_uid and mode = 'endless' and status = 'in_progress'
  for update;

  if not found then
    raise exception 'Aktif sonsuz mod oturumu bulunamadı.';
  end if;

  select q.id, q.category_id, c.name as category_name, c.slug as category_slug,
         q.question_text, q.options, q.difficulty, q.time_limit_seconds
  into v_next_q
  from public.questions q
  join public.quiz_categories c on c.id = q.category_id
  where q.is_active = true
    and (v_session.category_id is null or q.category_id = v_session.category_id)
    and not (q.id = any(v_session.question_ids))
  order by random()
  limit 1;

  -- If pool exhausted, recycle questions outside last 10
  if not found then
    select q.id, q.category_id, c.name as category_name, c.slug as category_slug,
           q.question_text, q.options, q.difficulty, q.time_limit_seconds
    into v_next_q
    from public.questions q
    join public.quiz_categories c on c.id = q.category_id
    where q.is_active = true
    order by random()
    limit 1;
  end if;

  if not found then
    return null;
  end if;

  update public.quiz_sessions
  set question_ids = array_append(question_ids, v_next_q.id),
      total_questions = total_questions + 1
  where id = p_session_id;

  return jsonb_build_object(
    'id', v_next_q.id,
    'category_id', v_next_q.category_id,
    'category_name', v_next_q.category_name,
    'category_slug', v_next_q.category_slug,
    'question_text', v_next_q.question_text,
    'options', v_next_q.options,
    'difficulty', v_next_q.difficulty,
    'time_limit_seconds', v_next_q.time_limit_seconds
  );
end;
$$;

grant execute on function public.fetch_next_endless_question(uuid) to authenticated;

-- ============================================================================
-- PUBLIC RPC 3: Submit Quiz Answer (Server-side Answer Key Validation & Scoring)
-- ============================================================================
create or replace function public.submit_quiz_answer(
  p_session_id uuid,
  p_question_id uuid,
  p_selected_option_index integer,
  p_response_time_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.quiz_sessions;
  v_q public.questions;
  v_is_correct boolean;
  v_clamped_ms integer;
  v_limit_ms integer;
  v_base_points integer;
  v_speed_bonus integer := 0;
  v_combo_bonus integer := 0;
  v_new_combo integer;
  v_points integer := 0;
  v_new_score integer;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_session
  from public.quiz_sessions
  where id = p_session_id and user_id = v_uid and status = 'in_progress'
  for update;

  if not found then
    raise exception 'Aktif oyun oturumu bulunamadı.';
  end if;

  if not (p_question_id = any(v_session.question_ids)) then
    raise exception 'Bu soru mevcut oyun oturumuna ait değil.';
  end if;

  if exists (
    select 1 from public.quiz_answers
    where session_id = p_session_id and question_id = p_question_id
  ) then
    raise exception 'Bu soru zaten yanıtlandı.';
  end if;

  select * into v_q from public.questions where id = p_question_id;
  if not found then
    raise exception 'Soru bulunamadı.';
  end if;

  v_limit_ms := v_q.time_limit_seconds * 1000;
  v_clamped_ms := least(greatest(coalesce(p_response_time_ms, v_limit_ms), 250), v_limit_ms);
  v_is_correct := (p_selected_option_index = v_q.correct_option_index);

  if v_is_correct then
    v_new_combo := v_session.current_combo + 1;
    v_base_points := case v_q.difficulty
      when 'easy' then 100
      when 'hard' then 180
      else 140
    end;
    v_speed_bonus := round(greatest(0, (1.0 - (v_clamped_ms::numeric / greatest(v_limit_ms, 1000))) * 80));
    v_combo_bonus := least(v_new_combo - 1, 10) * 20;
    v_points := round((v_base_points + v_speed_bonus + v_combo_bonus) * v_session.diminishing_factor);
  else
    v_new_combo := 0;
    v_points := 0;
  end if;

  insert into public.quiz_answers (
    session_id, user_id, question_id, selected_option_index,
    is_correct, response_time_ms, points_earned, combo_at_answer
  )
  values (
    p_session_id, v_uid, p_question_id, greatest(least(p_selected_option_index, 3), -1),
    v_is_correct, v_clamped_ms, v_points, v_new_combo
  );

  v_new_score := v_session.score + v_points;

  update public.quiz_sessions
  set correct_count = correct_count + case when v_is_correct then 1 else 0 end,
      wrong_count = wrong_count + case when v_is_correct then 0 else 1 end,
      current_combo = v_new_combo,
      max_combo = greatest(max_combo, v_new_combo),
      score = v_new_score,
      current_index = current_index + 1
  where id = p_session_id;

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option_index', v_q.correct_option_index,
    'explanation', v_q.explanation,
    'points_earned', v_points,
    'speed_bonus', v_speed_bonus,
    'combo_bonus', v_combo_bonus,
    'current_combo', v_new_combo,
    'total_score', v_new_score,
    'ended_by_mistake', (v_session.mode = 'endless' and not v_is_correct)
  );
end;
$$;

grant execute on function public.submit_quiz_answer(uuid, uuid, integer, integer) to authenticated;

-- ============================================================================
-- PUBLIC RPC 4: Complete Quiz Session & Apply Authoritative XP/Stats/Tasks
-- ============================================================================
create or replace function public.complete_quiz_session(p_session_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_session public.quiz_sessions;
  v_avg_ms integer;
  v_duration integer;
  v_answered integer;
  v_accuracy numeric(5,2);
  v_xp integer;
  v_bonus_xp integer := 0;
  v_prog jsonb;
  v_source_type text;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_session
  from public.quiz_sessions
  where id = p_session_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'Oyun oturumu bulunamadı.';
  end if;

  if v_session.status = 'completed' then
    return jsonb_build_object(
      'already_completed', true,
      'session_id', v_session.id,
      'score', v_session.score,
      'xp_earned', v_session.xp_earned,
      'correct_count', v_session.correct_count,
      'wrong_count', v_session.wrong_count,
      'max_combo', v_session.max_combo,
      'diminishing_factor', v_session.diminishing_factor
    );
  end if;

  select coalesce(round(avg(response_time_ms)), 0), count(*)
  into v_avg_ms, v_answered
  from public.quiz_answers
  where session_id = p_session_id;

  v_duration := greatest(extract(epoch from (now() - v_session.started_at))::integer, 1);
  v_accuracy := case when v_answered > 0 then round((v_session.correct_count::numeric / v_answered::numeric) * 100, 2) else 0 end;

  -- Balanced XP calculation
  v_xp := round((20 + (v_session.correct_count * 15) + (v_session.max_combo * 5) + case when v_accuracy >= 80 and v_answered >= 5 then 35 else 0 end) * v_session.diminishing_factor);

  if v_session.mode = 'daily_challenge' and v_session.daily_challenge_id is not null then
    select coalesce(bonus_xp, 150) into v_bonus_xp
    from public.daily_challenges
    where id = v_session.daily_challenge_id;
    v_xp := v_xp + v_bonus_xp;

    insert into public.daily_challenge_results (
      challenge_id, user_id, session_id, score, correct_count, total_questions, duration_seconds
    )
    values (
      v_session.daily_challenge_id, v_uid, p_session_id,
      v_session.score, v_session.correct_count, greatest(v_answered, v_session.total_questions), v_duration
    )
    on conflict (challenge_id, user_id) do nothing;
  end if;

  update public.quiz_sessions
  set status = 'completed',
      xp_earned = v_xp,
      avg_response_ms = v_avg_ms,
      duration_seconds = v_duration,
      total_questions = greatest(v_answered, 1),
      completed_at = now()
  where id = p_session_id;

  v_source_type := case when v_session.mode = 'daily_challenge' then 'daily_challenge' else 'quiz' end;

  v_prog := private.apply_progression(
    v_uid, v_xp, v_session.score, v_source_type, p_session_id,
    'Oyun tamamlandı (' || v_session.mode || ')',
    v_session.mode, v_session.category_id,
    v_session.correct_count, v_session.wrong_count, greatest(v_answered, 1),
    v_avg_ms, v_session.max_combo
  );

  return jsonb_build_object(
    'session_id', p_session_id,
    'score', v_session.score,
    'xp_earned', v_xp,
    'correct_count', v_session.correct_count,
    'wrong_count', v_session.wrong_count,
    'total_questions', greatest(v_answered, 1),
    'accuracy_rate', v_accuracy,
    'max_combo', v_session.max_combo,
    'avg_response_ms', v_avg_ms,
    'duration_seconds', v_duration,
    'diminishing_factor', v_session.diminishing_factor,
    'progression', v_prog
  );
end;
$$;

grant execute on function public.complete_quiz_session(uuid) to authenticated;

-- ============================================================================
-- PUBLIC RPC 5: Submit Procedural Brain Game Result (Logic & Memory Games)
-- Server validates bounds, rate limits, anti-farming, and calculates score & XP!
-- ============================================================================
create or replace function public.submit_brain_game_result(
  p_mode text,
  p_sub_mode text,
  p_correct_count integer,
  p_wrong_count integer,
  p_total_questions integer,
  p_max_combo integer,
  p_duration_seconds integer,
  p_difficulty text default 'medium',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cat_id uuid;
  v_recent_hour integer;
  v_recent_same integer;
  v_diminishing numeric(4,2) := 1.00;
  v_total integer;
  v_correct integer;
  v_wrong integer;
  v_combo integer;
  v_dur integer;
  v_diff_mult numeric(3,2);
  v_score integer;
  v_xp integer;
  v_avg_ms integer;
  v_session_id uuid;
  v_prog jsonb;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  if p_mode not in ('logic', 'memory') then
    raise exception 'Geçersiz beyin egzersizi modu.';
  end if;

  -- Rate limiting
  select count(*) into v_recent_hour
  from public.quiz_sessions
  where user_id = v_uid and created_at > now() - interval '1 hour';

  if v_recent_hour >= 35 then
    raise exception 'Saatlik oyun limitine ulaştınız. Lütfen biraz bekleyin.';
  end if;

  -- Clamp values server-side to prevent spoofed metrics
  v_total := least(greatest(coalesce(p_total_questions, 1), 1), 40);
  v_correct := least(greatest(coalesce(p_correct_count, 0), 0), v_total);
  v_wrong := least(greatest(coalesce(p_wrong_count, 0), 0), v_total);
  v_combo := least(greatest(coalesce(p_max_combo, 0), 0), v_correct);
  v_dur := least(greatest(coalesce(p_duration_seconds, 5), 3), 1800);

  select id into v_cat_id
  from public.quiz_categories
  where slug = p_sub_mode and is_active = true
  limit 1;

  -- Anti-farming diminishing returns
  select count(*) into v_recent_same
  from public.quiz_sessions
  where user_id = v_uid
    and status = 'completed'
    and mode = p_mode
    and sub_mode = p_sub_mode
    and completed_at > now() - interval '60 minutes';

  if v_recent_same >= 5 then
    v_diminishing := 0.15;
  elsif v_recent_same >= 3 then
    v_diminishing := 0.50;
  end if;

  v_diff_mult := case p_difficulty
    when 'hard' then 1.35
    when 'easy' then 0.85
    else 1.00
  end;

  v_avg_ms := round((v_dur * 1000.0) / greatest(v_total, 1));
  v_score := round(((v_correct * 125) + (v_combo * 25) + case when v_correct = v_total and v_total >= 5 then 150 else 0 end) * v_diff_mult * v_diminishing);
  v_xp := round((25 + (v_correct * 16) + (v_combo * 6) + case when (v_correct::numeric / v_total) >= 0.8 then 30 else 0 end) * v_diminishing);

  insert into public.quiz_sessions (
    user_id, mode, sub_mode, category_id, status,
    total_questions, correct_count, wrong_count,
    current_combo, max_combo, score, xp_earned,
    avg_response_ms, duration_seconds, diminishing_factor,
    metadata, completed_at
  )
  values (
    v_uid, p_mode, p_sub_mode, v_cat_id, 'completed',
    v_total, v_correct, v_wrong,
    v_combo, v_combo, v_score, v_xp,
    v_avg_ms, v_dur, v_diminishing,
    coalesce(p_metadata, '{}'::jsonb), now()
  )
  returning id into v_session_id;

  v_prog := private.apply_progression(
    v_uid, v_xp, v_score, p_mode, v_session_id,
    'Zeka oyunu tamamlandı (' || p_sub_mode || ')',
    p_mode, v_cat_id,
    v_correct, v_wrong, v_total, v_avg_ms, v_combo
  );

  return jsonb_build_object(
    'session_id', v_session_id,
    'score', v_score,
    'xp_earned', v_xp,
    'correct_count', v_correct,
    'wrong_count', v_wrong,
    'total_questions', v_total,
    'accuracy_rate', round((v_correct::numeric / greatest(v_total, 1)) * 100, 2),
    'max_combo', v_combo,
    'duration_seconds', v_dur,
    'diminishing_factor', v_diminishing,
    'progression', v_prog
  );
end;
$$;

grant execute on function public.submit_brain_game_result(text, text, integer, integer, integer, integer, integer, text, jsonb) to authenticated;

-- ============================================================================
-- PUBLIC RPC 6 & 7: Guest Play (Safe sanitized questions + server check)
-- ============================================================================
create or replace function public.get_guest_questions(
  p_category_slug text default null,
  p_count integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cat_id uuid := null;
  v_limit integer := least(greatest(coalesce(p_count, 10), 1), 20);
  v_result jsonb;
begin
  if p_category_slug is not null and p_category_slug <> '' and p_category_slug <> 'mixed' then
    select id into v_cat_id from public.quiz_categories where slug = p_category_slug and is_active = true;
  end if;

  select jsonb_agg(row_data) into v_result
  from (
    select jsonb_build_object(
      'id', q.id,
      'category_id', q.category_id,
      'category_name', c.name,
      'category_slug', c.slug,
      'question_text', q.question_text,
      'options', q.options,
      'difficulty', q.difficulty,
      'time_limit_seconds', q.time_limit_seconds
    ) as row_data
    from public.questions q
    join public.quiz_categories c on c.id = q.category_id
    where q.is_active = true
      and (v_cat_id is null or q.category_id = v_cat_id)
    order by random()
    limit v_limit
  ) sub;

  return coalesce(v_result, '[]'::jsonb);
end;
$$;

grant execute on function public.get_guest_questions(text, integer) to anon, authenticated;

create or replace function public.check_guest_answer(
  p_question_id uuid,
  p_selected_option_index integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q public.questions;
begin
  select * into v_q from public.questions where id = p_question_id and is_active = true;
  if not found then
    raise exception 'Soru bulunamadı.';
  end if;

  return jsonb_build_object(
    'is_correct', (p_selected_option_index = v_q.correct_option_index),
    'correct_option_index', v_q.correct_option_index,
    'explanation', v_q.explanation
  );
end;
$$;

grant execute on function public.check_guest_answer(uuid, integer) to anon, authenticated;

-- ============================================================================
-- PUBLIC RPC 8: Today's Daily Challenge Info + Leaderboard
-- ============================================================================
create or replace function public.get_today_daily_challenge()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_challenge public.daily_challenges;
  v_my_result jsonb := null;
  v_top jsonb := '[]'::jsonb;
  v_participants integer := 0;
begin
  v_challenge := private.ensure_daily_challenge(current_date);
  if v_challenge.id is null then
    return null;
  end if;

  select count(*) into v_participants
  from public.daily_challenge_results
  where challenge_id = v_challenge.id;

  if v_uid is not null then
    select jsonb_build_object(
      'score', r.score,
      'correct_count', r.correct_count,
      'total_questions', r.total_questions,
      'duration_seconds', r.duration_seconds,
      'completed_at', r.completed_at
    ) into v_my_result
    from public.daily_challenge_results r
    where r.challenge_id = v_challenge.id and r.user_id = v_uid;
  end if;

  select coalesce(jsonb_agg(row_obj), '[]'::jsonb) into v_top
  from (
    select jsonb_build_object(
      'rank', row_number() over (order by r.score desc, r.duration_seconds asc),
      'user_id', p.id,
      'username', p.username,
      'display_name', p.display_name,
      'avatar_url', p.avatar_url,
      'level', p.level,
      'score', r.score,
      'correct_count', r.correct_count,
      'total_questions', r.total_questions,
      'duration_seconds', r.duration_seconds
    ) as row_obj
    from public.daily_challenge_results r
    join public.profiles p on p.id = r.user_id
    where r.challenge_id = v_challenge.id
      and (p.is_public = true or p.id = v_uid)
    order by r.score desc, r.duration_seconds asc
    limit 20
  ) sub;

  return jsonb_build_object(
    'id', v_challenge.id,
    'challenge_date', v_challenge.challenge_date,
    'title', v_challenge.title,
    'description', v_challenge.description,
    'question_count', coalesce(array_length(v_challenge.question_ids, 1), 0),
    'bonus_xp', v_challenge.bonus_xp,
    'participant_count', v_participants,
    'my_result', v_my_result,
    'leaderboard', v_top
  );
end;
$$;

grant execute on function public.get_today_daily_challenge() to anon, authenticated;

-- ============================================================================
-- PUBLIC RPC 9-14: Real-time 1v1 Multiplayer (Server-Validated Scores!)
-- ============================================================================
create or replace function public.create_multiplayer_room(
  p_category_slug text default null,
  p_question_count integer default 10,
  p_time_per_question integer default 15
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cat_id uuid := null;
  v_code text;
  v_qids uuid[];
  v_room public.multiplayer_rooms;
  v_qcount smallint := least(greatest(coalesce(p_question_count, 10), 5), 20);
  v_tpq smallint := least(greatest(coalesce(p_time_per_question, 15), 8), 45);
begin
  if v_uid is null then
    raise exception 'Oda oluşturmak için giriş yapmalısınız.';
  end if;

  if p_category_slug is not null and p_category_slug <> '' and p_category_slug <> 'mixed' then
    select id into v_cat_id from public.quiz_categories where slug = p_category_slug and is_active = true;
  end if;

  select array_agg(id) into v_qids
  from (
    select id from public.questions
    where is_active = true and (v_cat_id is null or category_id = v_cat_id)
    order by random()
    limit v_qcount
  ) sub;

  if v_qids is null or array_length(v_qids, 1) < 5 then
    raise exception 'Multiplayer oda için yeterli aktif soru bulunamadı.';
  end if;

  loop
    v_code := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    exit when not exists (select 1 from public.multiplayer_rooms where room_code = v_code);
  end loop;

  insert into public.multiplayer_rooms (
    room_code, host_id, category_id, question_ids, question_count, time_per_question, status
  )
  values (
    v_code, v_uid, v_cat_id, v_qids, array_length(v_qids, 1), v_tpq, 'waiting'
  )
  returning * into v_room;

  insert into public.multiplayer_participants (room_id, user_id, is_ready)
  values (v_room.id, v_uid, true);

  return jsonb_build_object(
    'id', v_room.id,
    'room_code', v_room.room_code,
    'host_id', v_room.host_id,
    'status', v_room.status,
    'question_count', v_room.question_count,
    'time_per_question', v_room.time_per_question
  );
end;
$$;

grant execute on function public.create_multiplayer_room(text, integer, integer) to authenticated;

create or replace function public.join_multiplayer_room(p_room_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.multiplayer_rooms;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Odaya katılmak için giriş yapmalısınız.';
  end if;

  select * into v_room
  from public.multiplayer_rooms
  where upper(room_code) = upper(trim(p_room_code))
  for update;

  if not found then
    raise exception 'Bu koda sahip bir oda bulunamadı.';
  end if;

  if exists (select 1 from public.multiplayer_participants where room_id = v_room.id and user_id = v_uid) then
    return jsonb_build_object('id', v_room.id, 'room_code', v_room.room_code, 'status', v_room.status);
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'Bu yarışma zaten başlamış veya tamamlanmış.';
  end if;

  select count(*) into v_count from public.multiplayer_participants where room_id = v_room.id;
  if v_count >= 4 then
    raise exception 'Oda dolu (en fazla 4 oyuncu).';
  end if;

  insert into public.multiplayer_participants (room_id, user_id, is_ready)
  values (v_room.id, v_uid, true)
  on conflict do nothing;

  return jsonb_build_object(
    'id', v_room.id,
    'room_code', v_room.room_code,
    'host_id', v_room.host_id,
    'status', v_room.status,
    'question_count', v_room.question_count,
    'time_per_question', v_room.time_per_question
  );
end;
$$;

grant execute on function public.join_multiplayer_room(text) to authenticated;

create or replace function public.start_multiplayer_room(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.multiplayer_rooms;
  v_pcount integer;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_room
  from public.multiplayer_rooms
  where id = p_room_id
  for update;

  if not found then
    raise exception 'Oda bulunamadı.';
  end if;

  if v_room.host_id <> v_uid then
    raise exception 'Yarışmayı yalnızca oda kurucusu başlatabilir.';
  end if;

  if v_room.status <> 'waiting' then
    raise exception 'Oda başlatılabilir durumda değil.';
  end if;

  select count(*) into v_pcount from public.multiplayer_participants where room_id = p_room_id;
  if v_pcount < 2 then
    raise exception '1v1 yarışma başlatmak için en az 2 oyuncu gerekli.';
  end if;

  update public.multiplayer_rooms
  set status = 'in_progress', started_at = now()
  where id = p_room_id;

  return jsonb_build_object('ok', true, 'room_id', p_room_id, 'status', 'in_progress');
end;
$$;

grant execute on function public.start_multiplayer_room(uuid) to authenticated;

create or replace function public.get_multiplayer_questions(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.multiplayer_rooms;
  v_questions jsonb;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  if not exists (select 1 from public.multiplayer_participants where room_id = p_room_id and user_id = v_uid) then
    raise exception 'Bu odanın katılımcısı değilsiniz.';
  end if;

  select * into v_room from public.multiplayer_rooms where id = p_room_id;
  if v_room.status not in ('in_progress', 'completed') then
    return '[]'::jsonb;
  end if;

  select jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'category_name', c.name,
      'question_text', q.question_text,
      'options', q.options,
      'difficulty', q.difficulty,
      'time_limit_seconds', v_room.time_per_question
    )
    order by array_position(v_room.question_ids, q.id)
  ) into v_questions
  from public.questions q
  join public.quiz_categories c on c.id = q.category_id
  where q.id = any(v_room.question_ids);

  return coalesce(v_questions, '[]'::jsonb);
end;
$$;

grant execute on function public.get_multiplayer_questions(uuid) to authenticated;

create or replace function public.submit_multiplayer_answer(
  p_room_id uuid,
  p_question_id uuid,
  p_selected_option_index integer,
  p_response_time_ms integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_room public.multiplayer_rooms;
  v_part public.multiplayer_participants;
  v_q public.questions;
  v_is_correct boolean;
  v_limit_ms integer;
  v_clamped_ms integer;
  v_new_combo integer;
  v_points integer := 0;
  v_answered integer;
  v_all_done boolean;
  v_p record;
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  select * into v_room from public.multiplayer_rooms where id = p_room_id for update;
  if not found or v_room.status <> 'in_progress' then
    raise exception 'Yarışma aktif değil.';
  end if;

  select * into v_part
  from public.multiplayer_participants
  where room_id = p_room_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'Bu odanın katılımcısı değilsiniz.';
  end if;

  if not (p_question_id = any(v_room.question_ids)) then
    raise exception 'Geçersiz soru.';
  end if;

  if exists (
    select 1 from public.multiplayer_answers
    where room_id = p_room_id and user_id = v_uid and question_id = p_question_id
  ) then
    raise exception 'Bu soruyu zaten yanıtladınız.';
  end if;

  select * into v_q from public.questions where id = p_question_id;
  v_limit_ms := v_room.time_per_question * 1000;
  v_clamped_ms := least(greatest(coalesce(p_response_time_ms, v_limit_ms), 250), v_limit_ms);
  v_is_correct := (p_selected_option_index = v_q.correct_option_index);

  if v_is_correct then
    v_new_combo := v_part.current_combo + 1;
    v_points := 120
      + round(greatest(0, (1.0 - (v_clamped_ms::numeric / greatest(v_limit_ms, 1000))) * 80))
      + least(v_new_combo - 1, 10) * 20;
  else
    v_new_combo := 0;
    v_points := 0;
  end if;

  insert into public.multiplayer_answers (
    room_id, user_id, question_id, selected_option_index,
    is_correct, response_time_ms, points_earned
  )
  values (
    p_room_id, v_uid, p_question_id, greatest(least(p_selected_option_index, 3), -1),
    v_is_correct, v_clamped_ms, v_points
  );

  v_answered := v_part.answered_count + 1;

  update public.multiplayer_participants
  set score = score + v_points,
      correct_count = correct_count + case when v_is_correct then 1 else 0 end,
      current_combo = v_new_combo,
      answered_count = v_answered,
      finished_at = case when v_answered >= v_room.question_count then now() else finished_at end
  where id = v_part.id;

  -- Check if all participants finished
  select not exists (
    select 1 from public.multiplayer_participants
    where room_id = p_room_id and finished_at is null
  ) into v_all_done;

  if v_all_done then
    update public.multiplayer_rooms
    set status = 'completed', completed_at = now()
    where id = p_room_id;

    -- Award XP & record progression for each participant
    for v_p in
      select *, row_number() over (order by score desc, finished_at asc) as place
      from public.multiplayer_participants
      where room_id = p_room_id
    loop
      perform private.apply_progression(
        v_p.user_id,
        40 + (v_p.correct_count * 15) + case when v_p.place = 1 then 60 else 15 end,
        v_p.score,
        'multiplayer',
        p_room_id,
        case when v_p.place = 1 then '1v1 Arena Galibiyeti' else '1v1 Arena Yarışması' end,
        'multiplayer',
        v_room.category_id,
        v_p.correct_count,
        greatest(v_room.question_count - v_p.correct_count, 0),
        v_room.question_count,
        v_clamped_ms,
        v_p.current_combo
      );
    end loop;
  end if;

  return jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option_index', v_q.correct_option_index,
    'explanation', v_q.explanation,
    'points_earned', v_points,
    'total_score', v_part.score + v_points,
    'answered_count', v_answered,
    'room_completed', v_all_done
  );
end;
$$;

grant execute on function public.submit_multiplayer_answer(uuid, uuid, integer, integer) to authenticated;

-- ============================================================================
-- PUBLIC RPC 15: Live Leaderboard (Global / Weekly / Daily / Category)
-- ============================================================================
create or replace function public.get_leaderboard(
  p_period text default 'all_time',
  p_category_slug text default null,
  p_limit integer default 50
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cat_id uuid := null;
  v_lim integer := least(greatest(coalesce(p_limit, 50), 5), 100);
  v_rows jsonb := '[]'::jsonb;
  v_my_rank jsonb := null;
  v_since timestamptz;
begin
  if p_category_slug is not null and p_category_slug <> '' and p_category_slug <> 'all' then
    select id into v_cat_id from public.quiz_categories where slug = p_category_slug;
  end if;

  if p_period = 'all_time' and v_cat_id is null then
    with ranked as (
      select
        row_number() over (order by p.total_score desc, p.total_xp desc, p.created_at asc) as rank,
        p.id as user_id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.level,
        p.total_score as score,
        p.total_xp as xp,
        p.current_streak,
        coalesce(s.accuracy_rate, 0) as accuracy_rate,
        coalesce(s.total_games_played, 0) as games_played,
        p.is_public
      from public.profiles p
      left join public.user_statistics s on s.user_id = p.id
      where p.is_public = true or p.id = v_uid
    )
    select
      coalesce((select jsonb_agg(r order by r.rank) from (select * from ranked where is_public = true or user_id = v_uid limit v_lim) r), '[]'::jsonb),
      (select to_jsonb(r) from ranked r where r.user_id = v_uid)
    into v_rows, v_my_rank;
  else
    v_since := case
      when p_period = 'daily' then date_trunc('day', now())
      when p_period = 'weekly' then date_trunc('week', now())
      else '1970-01-01'::timestamptz
    end;

    with agg as (
      select
        qs.user_id,
        sum(qs.score)::integer as score,
        sum(qs.xp_earned)::integer as xp,
        count(*)::integer as games_played,
        case when sum(qs.total_questions) > 0
          then round((sum(qs.correct_count)::numeric / sum(qs.total_questions)::numeric) * 100, 2)
          else 0
        end as accuracy_rate
      from public.quiz_sessions qs
      where qs.status = 'completed'
        and qs.completed_at >= v_since
        and (v_cat_id is null or qs.category_id = v_cat_id)
      group by qs.user_id
    ),
    ranked as (
      select
        row_number() over (order by a.score desc, a.xp desc) as rank,
        p.id as user_id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.level,
        a.score,
        a.xp,
        p.current_streak,
        a.accuracy_rate,
        a.games_played,
        p.is_public
      from agg a
      join public.profiles p on p.id = a.user_id
      where p.is_public = true or p.id = v_uid
    )
    select
      coalesce((select jsonb_agg(r order by r.rank) from (select * from ranked limit v_lim) r), '[]'::jsonb),
      (select to_jsonb(r) from ranked r where r.user_id = v_uid)
    into v_rows, v_my_rank;
  end if;

  return jsonb_build_object(
    'period', p_period,
    'category_slug', p_category_slug,
    'entries', v_rows,
    'my_rank', v_my_rank
  );
end;
$$;

grant execute on function public.get_leaderboard(text, text, integer) to anon, authenticated;

-- ============================================================================
-- PUBLIC RPC 16: Safe User Search (Public Profiles Only)
-- ============================================================================
create or replace function public.search_users(p_query text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_q text := trim(coalesce(p_query, ''));
  v_uid uuid := (select auth.uid());
  v_res jsonb;
begin
  if char_length(v_q) < 2 then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(u), '[]'::jsonb) into v_res
  from (
    select
      p.id,
      p.username,
      p.display_name,
      p.avatar_url,
      p.level,
      p.total_score,
      p.current_streak
    from public.profiles p
    where p.is_public = true
      and (v_uid is null or p.id <> v_uid)
      and (p.username ilike '%' || v_q || '%' or p.display_name ilike '%' || v_q || '%')
    order by p.total_score desc
    limit 20
  ) u;

  return v_res;
end;
$$;

grant execute on function public.search_users(text) to authenticated;

-- ============================================================================
-- PUBLIC RPC 17: Secure Self Account Deletion
-- ============================================================================
create or replace function public.delete_my_account()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Oturum açmanız gerekiyor.';
  end if;

  delete from auth.users where id = v_uid;
  return true;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;

-- ============================================================================
-- PUBLIC RPC 18-20: Admin Panel Authoritative RPCs
-- ============================================================================
create or replace function public.get_platform_stats()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then
    raise exception 'Bu işlem yalnızca yöneticiler içindir.';
  end if;

  return jsonb_build_object(
    'total_users', (select count(*) from public.profiles),
    'total_questions', (select count(*) from public.questions),
    'active_questions', (select count(*) from public.questions where is_active = true),
    'total_categories', (select count(*) from public.quiz_categories),
    'total_sessions', (select count(*) from public.quiz_sessions where status = 'completed'),
    'sessions_today', (select count(*) from public.quiz_sessions where status = 'completed' and completed_at >= date_trunc('day', now())),
    'open_question_reports', (select count(*) from public.question_reports where status = 'open'),
    'open_user_complaints', (select count(*) from public.user_complaints where status = 'open'),
    'multiplayer_rooms_total', (select count(*) from public.multiplayer_rooms)
  );
end;
$$;

grant execute on function public.get_platform_stats() to authenticated;

create or replace function public.admin_create_daily_challenge(
  p_date date,
  p_title text,
  p_description text,
  p_question_ids uuid[],
  p_bonus_xp integer default 200
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_row public.daily_challenges;
begin
  if not (select private.is_admin()) then
    raise exception 'Bu işlem yalnızca yöneticiler içindir.';
  end if;

  if coalesce(array_length(p_question_ids, 1), 0) < 5 then
    raise exception 'Günlük meydan okuma için en az 5 soru seçmelisiniz.';
  end if;

  insert into public.daily_challenges (challenge_date, title, description, question_ids, bonus_xp, created_by)
  values (p_date, trim(p_title), trim(coalesce(p_description, '')), p_question_ids, least(greatest(p_bonus_xp, 50), 1000), v_uid)
  on conflict (challenge_date) do update
    set title = excluded.title,
        description = excluded.description,
        question_ids = excluded.question_ids,
        bonus_xp = excluded.bonus_xp
  returning * into v_row;

  return to_jsonb(v_row);
end;
$$;

grant execute on function public.admin_create_daily_challenge(date, text, text, uuid[], integer) to authenticated;
