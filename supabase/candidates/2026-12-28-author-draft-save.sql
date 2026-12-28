-- Candidate only. Test in disposable DB before applying to production.
begin;
create or replace function public.save_author_draft_v1(
  p_book uuid, p_chapter uuid, p_create boolean,
  p_title text, p_content text, p_base_title text, p_base_content text
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  b_status text;
  old_title text;
  old_content text;
  next_num integer;
  next_sort integer;
begin
  if auth.uid() is null or p_book is null or p_chapter is null or p_create is null then
    raise exception 'draft_access_denied' using errcode='42501';
  end if;
  if p_title is null or length(btrim(p_title)) not between 1 and 200 or p_content is null or length(p_content)>1000000 then
    raise exception 'draft_invalid' using errcode='22023';
  end if;
  -- Lock book first, so publish/owner changes cannot race this draft write.
  select b.status into b_status from public.books b
    where b.id=p_book and b.owner_id=auth.uid() for update;
  if not found or b_status is distinct from 'draft' then
    raise exception 'draft_access_denied' using errcode='42501';
  end if;
  select c.title,c.content into old_title,old_content from public.chapters c
    where c.id=p_chapter and c.book_id=p_book for update;
  if p_create then
    if found then
      if old_title is not distinct from btrim(p_title) and old_content is not distinct from p_content then return p_chapter; end if;
      raise exception 'draft_conflict' using errcode='40001';
    end if;
    select coalesce(max(c.num),0)+1,coalesce(max(c.sort_order),0)+1 into next_num,next_sort
      from public.chapters c where c.book_id=p_book;
    insert into public.chapters(id,book_id,num,sort_order,title,content)
      values(p_chapter,p_book,next_num,next_sort,btrim(p_title),p_content);
  else
    if not found then raise exception 'draft_access_denied' using errcode='42501'; end if;
    if old_title is distinct from p_base_title or old_content is distinct from p_base_content then
      raise exception 'draft_conflict' using errcode='40001';
    end if;
    update public.chapters set title=btrim(p_title),content=p_content
      where id=p_chapter and book_id=p_book;
    if not found then raise exception 'draft_access_denied' using errcode='42501'; end if;
  end if;
  return p_chapter;
end;
$$;
revoke all on function public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text) from public, anon;
grant execute on function public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text) to authenticated;
commit;
